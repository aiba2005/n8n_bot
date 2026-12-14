// Shared pure helpers embedded in Code nodes by build_workflow.py.
function language() {
    return $('Prepare request').first().json.language;
}
function failure(code = 'unavailable', reason = null) {
    return [{json: {error: code, language: language(), stage: CURRENT_STAGE, reason}}];
}
function modelObject(value) {
    const body = value.body || value;
    if (body.error) {
        const description = JSON.stringify(body.error);
        return {error: /429|rate.?limit/i.test(description) ? 'rateLimit' : /timed?\s*out|timeout/i.test(description) ? 'timeout' : 'unavailable', reason: 'provider_error'};
    }
    const choice = body.choices?.[0];
    if (!choice || choice.finish_reason !== 'stop') {
        return {error: choice?.finish_reason === 'length' ? 'truncated' : 'unavailable', validation_error: choice?.finish_reason === 'length' ? 'truncated' : 'empty_completion'};
    }
    try {
        const content = String(choice.message.content || '').trim().replace(/^```(?:json)?\s*/i, '');
        // Some providers append a duplicate suffix after an otherwise complete
        // JSON object. Read one balanced object; never repair missing content.
        let end = -1, depth = 0, quoted = false, escaped = false;
        if (!content.startsWith('{')) return {error: 'unavailable', validation_error: 'invalid_json'};
        for (let i = 0; i < content.length; i++) {
            const character = content[i];
            if (quoted) {
                if (escaped) escaped = false;
                else if (character === '\\') escaped = true;
                else if (character === '"') quoted = false;
            } else if (character === '"') quoted = true;
            else if (character === '{' || character === '[') depth++;
            else if (character === '}' || character === ']') {
                if (--depth === 0) {end = i + 1; break;}
            }
        }
        if (end < 0) return {error: 'unavailable', validation_error: 'invalid_json'};
        const parsed = JSON.parse(content.slice(0, end));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {error: 'unavailable', validation_error: 'invalid_json'};
    } catch {
        return {error: 'unavailable', validation_error: 'invalid_json'};
    }
}
function categoryPath(raw) {
    if (typeof raw !== 'string') return null;
    const match = raw.trim().match(/^(?:https:\/\/stat\.gov\.kg)?(\/(?:ru|kg)\/opendata\/category\/\d+\/)$/);
    return match ? match[1] : null;
}
function dataPath(raw) {
    if (typeof raw !== 'string') return null;
    const match = raw.trim().match(/^(?:https:\/\/stat\.gov\.kg)?(\/(?:ru|kg)\/opendata\/category\/\d+\/json\/?)(?:\?[^#]*)?$/);
    return match ? match[1] : null;
}
function llmRequest(system, user, maxTokens = 2048) {
    return {
        model: maxTokens >= 4096 ? 'openai/gpt-4.1-mini' : 'google/gemini-2.5-flash-lite',
        temperature: 0.1,
        max_tokens: maxTokens,
        response_format: {type: 'json_object'},
        messages: [{role: 'system', content: system}, {role: 'user', content: JSON.stringify(user)}],
    };
}
