"""Headless Edge checks for rendering, controls, persistence and mobile layout.

Uses synthetic chart fixtures and intercepts API calls; no model calls are made.
"""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright, expect

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"


def response(language):
    kg = language == "kg"
    return {"answer": "Калктын санынын өзгөрүшү." if kg else "Динамика численности населения.", "language": language,
            "charts": [{"version": 1, "type": "line", "title": "Калктын саны" if kg else "Численность населения",
                        "unit": "миң адам" if kg else "тыс. человек", "labels": ["2022", "2023", "2024"],
                        "series": [{"name": "Кыргыз Республикасы" if kg else "Кыргызстан", "values": [7000, None, 7281.8]},
                                   {"name": "Бишкек", "values": [1100, 1150, 1200]}],
                        "sources": ["https://stat.gov.kg/ru/opendata/category/316/"], "derived": False}]}


def main():
    ARTIFACTS.mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 1050}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        calls = []

        def chat(route):
            headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type"}
            if route.request.method == "OPTIONS":
                route.fulfill(status=204, headers=headers)
                return
            payload = route.request.post_data_json
            calls.append(payload)
            if payload['message'] == 'Сервис катасын текшер':
                route.fulfill(status=503, json={'detail': {'code': 'badGateway', 'language': 'kg'}}, headers=headers)
                return
            if payload['message'] == 'Жоопту тактоо':
                route.fulfill(status=200, json={'answer': 'Жылды жана аймакты тактаңыз.', 'language': 'kg', 'needs_clarification': True}, headers=headers)
                return
            route.fulfill(status=200, json=response(payload["language"]), headers=headers)

        page.route("**/chat", chat)
        page.route("**/sessions/**", lambda route: route.fulfill(status=204, headers={"Access-Control-Allow-Origin": "*"}))
        page.goto("http://localhost:5500", wait_until="networkidle")
        page.locator("#messageInput").fill("Покажи график населения за 2022–2024 годы")
        page.locator("#chatForm").evaluate("form => form.requestSubmit()")
        figure = page.locator(".stat-chart").first
        expect(figure).to_be_visible()
        expect(figure.locator("circle")).to_have_count(5)
        figure.get_by_role("button", name="Столбцы", exact=True).click()
        expect(figure.locator("rect[tabindex]")).to_have_count(5)
        expect(figure.locator("circle")).to_have_count(0)
        figure.get_by_role("button", name="Линии", exact=True).click()
        expect(figure.locator("circle")).to_have_count(5)
        figure.locator("summary").click()
        expect(figure.locator("tbody tr")).to_have_count(3)
        expect(figure.locator("td").filter(has_text="Нет данных")).to_have_count(1)
        with page.expect_download() as event:
            figure.get_by_role("button", name="Скачать SVG", exact=True).click()
        target = ARTIFACTS / "chart-export.svg"
        event.value.save_as(target)
        assert ET.parse(target).getroot().tag.endswith("svg")
        figure.screenshot(path=ARTIFACTS / "chart-desktop.png")
        page.reload(wait_until="networkidle")
        expect(page.locator(".stat-chart")).to_have_count(1)
        assert len(calls) == 1, "Reload called API instead of restoring the chart"
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile page overflows horizontally"
        page.locator(".stat-chart").screenshot(path=ARTIFACTS / "chart-mobile.png")
        page.locator('[data-language="kg"]').click()
        page.locator("#messageInput").fill("Калктын санынын графигин көрсөт")
        page.locator("#chatForm").evaluate("form => form.requestSubmit()")
        expect(page.locator(".stat-chart")).to_have_count(2)
        ky = page.locator(".stat-chart").last
        expect(ky).to_have_attribute("lang", "ky")
        expect(ky.get_by_role("button", name="Мамычалар", exact=True)).to_be_visible()
        ky.screenshot(path=ARTIFACTS / "chart-kyrgyz-mobile.png")
        page.locator('#messageInput').fill('Сервис катасын текшер')
        page.locator('#chatForm').evaluate('form => form.requestSubmit()')
        expect(page.locator('.message--error')).to_contain_text('Статистика сервиси убактылуу жеткиликсиз')
        expect(page.locator('.message--error')).not_to_contain_text('Байланышты текшерип')
        page.locator('#messageInput').fill('Жоопту тактоо')
        page.locator('#chatForm').evaluate('form => form.requestSubmit()')
        expect(page.locator('.message--bot').last).to_contain_text('Жылды жана аймакты тактаңыз.')
        expect(page.locator('.message--bot').last).not_to_have_class(re.compile('message--error'))
        assert not errors, errors
        browser.close()
    print("PASS desktop/mobile charts, exact table, missing data, view toggle, SVG export, reload persistence and Kyrgyz labels")


if __name__ == "__main__":
    main()
