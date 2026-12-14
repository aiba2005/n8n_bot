"""Build the versioned n8n workflow, reusing only its existing credential reference.

Usage: python build_workflow.py --source private_data/n8n_data/workflow-published-before-fixes.json
This creates a reviewable JSON file; it does not publish or change a database.
"""

import argparse
import json
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parent


def build(source, debug_executions=False):
    original = json.loads(source.read_text(encoding="utf-8-sig"))
    if isinstance(original, list):
        original = original[0]
    credentials = next(n["credentials"] for n in original["nodes"] if "openRouterApi" in n.get("credentials", {}))
    nodes, connections = [], {}
    common = (ROOT / "workflow/common.js").read_text(encoding="utf-8")

    def node(name, kind, parameters, version=1, **extra):
        nodes.append({"id": str(uuid4()), "name": name, "type": "n8n-nodes-base." + kind,
                      "typeVersion": version, "position": [len(nodes) % 7 * 260, len(nodes) // 7 * 240],
                      "parameters": parameters, **extra})
        return name

    def connect(start, end, branch=0):
        main = connections.setdefault(start, {"main": []})["main"]
        while len(main) <= branch:
            main.append([])
        main[branch].append({"node": end, "type": "main", "index": 0})

    def code(name, filename=None, script=None):
        helpers = (ROOT / "workflow/chart_helpers.js").read_text(encoding="utf-8") if filename in {"prepare_answer.js", "validate_answer.js"} else ""
        return node(name, "code", {"jsCode": "const CURRENT_STAGE = " + json.dumps(name) + ";\n" + common + "\n" + helpers + "\n" + (script if script is not None else (ROOT / "workflow" / filename).read_text(encoding="utf-8"))}, 2)

    def condition(name, expression):
        return node(name, "if", {"conditions": {"options": {"typeValidation": "strict", "version": 2},
                    "conditions": [{"id": str(uuid4()), "leftValue": expression, "rightValue": True,
                                    "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
                    "combinator": "and"}, "options": {}}, 2.2)

    def gate(start, next_node, attach=True):
        check = condition(start + " ready?", "={{ Boolean($json.requestBody || (!$json.answer && ($json.selectedUrl || $json.jsonLink))) && !$json.error }}")
        if attach:
            connect(start, check)
        connect(check, next_node)
        connect(check, "Respond", 1)
        return check

    def http(name, url, model=False):
        parameters = {"url": url, "options": {"timeout": 25000 if model else 15000,
            "response": {"response": {"responseFormat": "json" if model else "text", **({} if model else {"outputPropertyName": "pageHtml"})}}}}
        extra = {"retryOnFail": True, "maxTries": 2, "waitBetweenTries": 1500, "onError": "continueRegularOutput"}
        if model:
            parameters.update({"method": "POST", "authentication": "predefinedCredentialType", "nodeCredentialType": "openRouterApi",
                               "sendBody": True, "specifyBody": "json", "jsonBody": "={{ $json.requestBody }}"})
            extra["credentials"] = credentials
        return node(name, "httpRequest", parameters, 4.2, **extra)

    def llm(stage, prepare, parse):
        call = http(stage + " model", "https://openrouter.ai/api/v1/chat/completions", True)
        inspect = code(stage + " inspect", script=f"""
const result = modelObject($json);
const original = $('{prepare}').first().json.requestBody;
const needsRetry = result.error === 'truncated' || (result.error === 'unavailable' && !$json.error);
return [{{json: {{...$json, needsRetry, requestBody: {{...original, max_tokens: Math.min(original.max_tokens * 2, 12288)}}}}}}];
""")
        retry_if = condition(stage + " retry?", "={{ $json.needsRetry === true }}")
        retry = http(stage + " retry model", "https://openrouter.ai/api/v1/chat/completions", True)
        if prepare == "Prepare selection":
            direct = condition("Already selected datasets?", "={{ Boolean($json.directSelection) }}")
            connect(prepare, direct)
            connect(direct, parse)
            check = gate(prepare, call, attach=False)
            connect(direct, check, 1)
        else:
            gate(prepare, call)
        connect(call, inspect)
        connect(inspect, retry_if)
        connect(retry_if, retry)
        connect(retry, parse)
        connect(retry_if, parse, 1)

    def html(name, data_jobs=False):
        values = [{"key": "jsonLink", "cssSelector": 'a[href$="/json"], a[href$="/json/"]', "returnValue": "attribute", "attribute": "href"},
                  {"key": "title", "cssSelector": "h1"}]
        if not data_jobs:
            values.extend([{"key": "linkText", "cssSelector": 'a[href*="/opendata/category/"]', "returnArray": True},
                           {"key": "linkUrl", "cssSelector": 'a[href*="/opendata/category/"]', "returnValue": "attribute", "attribute": "href", "returnArray": True}])
        return node(name, "html", {"operation": "extractHtmlContent", "dataPropertyName": "pageHtml",
                    "extractionValues": {"values": values}, "options": {"trimValues": True, "cleanUpText": True}}, 1.2,
                    onError="continueRegularOutput")

    node("Webhook", "webhook", {"httpMethod": "POST", "path": "chat", "responseMode": "responseNode", "options": {}}, 2.1,
         webhookId=next(n.get("webhookId", str(uuid4())) for n in original["nodes"] if n["type"] == "n8n-nodes-base.webhook"))
    code("Prepare request", "prepare_request.js")
    http("Fetch index", "https://stat.gov.kg/ru/opendata/")
    html("Extract index")
    code("Prepare router", "prepare_router.js")
    code("Parse route", "parse_route.js")
    http("Fetch category pages", "={{ 'https://stat.gov.kg' + $json.selectedUrl }}")
    html("Extract category pages")
    code("Prepare selection", "prepare_selection.js")
    code("Parse selection", "parse_selection.js")
    http("Fetch selected pages", "={{ 'https://stat.gov.kg' + $json.selectedUrl }}")
    html("Extract selected pages", data_jobs=True)
    code("Prepare data jobs", "prepare_data_jobs.js")
    data_http = http("Fetch datasets", "={{ 'https://stat.gov.kg' + $json.jsonLink }}")
    nodes[-1]["parameters"]["options"]["response"]["response"]["outputPropertyName"] = "datasetText"
    code("Prepare answer", "prepare_answer.js")
    code("Validate answer", "validate_answer.js")
    code("Prepare correction", script="return $input.all();")
    code("Validate corrected answer", "validate_answer.js")
    code("Accept answer", script="return $input.all();")
    repair_if = condition("Repair language?", "={{ $json.needsRepair === true && !$json.error }}")
    code("Prepare repair", script="return [{json: $('Accept answer').first().json}];")
    code("Finalize answer", "finalize_answer.js")
    node("Respond", "respondToWebhook", {"respondWith": "json", "responseBody": "={{ $json }}", "options": {}}, 1.5)

    for start, end in [("Webhook", "Prepare request"), ("Prepare request", "Fetch index"), ("Fetch index", "Extract index"),
                       ("Extract index", "Prepare router"), ("Fetch category pages", "Extract category pages"),
                       ("Extract category pages", "Prepare selection"), ("Fetch selected pages", "Extract selected pages"),
                       ("Extract selected pages", "Prepare data jobs"), (data_http, "Prepare answer")]:
        connect(start, end)
    gate("Parse route", "Fetch category pages")
    gate("Parse selection", "Fetch selected pages")
    gate("Prepare data jobs", "Fetch datasets")
    llm("Router", "Prepare router", "Parse route")
    llm("Selection", "Prepare selection", "Parse selection")
    llm("Answer", "Prepare answer", "Validate answer")
    llm("Correction", "Prepare correction", "Validate corrected answer")
    retry_answer = condition("Correct answer?", "={{ $json.retryAnswer === true }}")
    answer_ok = condition("Answer valid?", "={{ !$json.error }}")
    connect("Validate answer", retry_answer)
    connect(retry_answer, "Prepare correction")
    connect(retry_answer, answer_ok, 1)
    connect("Validate corrected answer", answer_ok)
    connect(answer_ok, "Accept answer")
    connect(answer_ok, "Respond", 1)
    connect("Accept answer", repair_if)
    connect(repair_if, "Prepare repair")
    connect(repair_if, "Finalize answer", 1)
    llm("Repair", "Prepare repair", "Finalize answer")
    connect("Finalize answer", "Respond")

    return [{"id": original["id"], "name": original["name"], "active": True,
             "nodes": nodes, "connections": connections,
             "settings": {"executionOrder": "v1", "executionTimeout": 180, "saveDataSuccessExecution": "all" if debug_executions else "none", "saveDataErrorExecution": "all"},
             "versionId": str(uuid4()), "staticData": None, "pinData": {}}]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--debug-executions", action="store_true")
    args = parser.parse_args()
    target = ROOT / "n8n_workflows/STAT_ASSISTENT.json"
    target.write_text(json.dumps(build(args.source, args.debug_executions), ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Built {target}")
