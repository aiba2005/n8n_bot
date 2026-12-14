"use strict";

(() => {
    const NS = "http://www.w3.org/2000/svg";
    const COLORS = ["#2563eb", "#0d9488", "#9333ea", "#d97706", "#dc2626", "#475569"];
    const WORDS = {
        ru: {line: "Линии", bar: "Столбцы", table: "Точные данные", download: "Скачать SVG", source: "Источник", axis: "Период / регион", missing: "Нет данных", gaps: "Пропуски означают отсутствие данных, а не нулевые значения.", derived: "Итог рассчитан по данным регионов."},
        kg: {line: "Сызыктар", bar: "Мамычалар", table: "Так маалыматтар", download: "SVG жүктөө", source: "Булак", axis: "Мезгил / аймак", missing: "Маалымат жок", gaps: "Боштуктар маалыматтын жоктугун билдирет, нөлдүк маанини эмес.", derived: "Жалпы сан аймактардын маалыматтарынан эсептелди."},
    };
    function normalizeList(raw) {
        if (!Array.isArray(raw) || raw.length > 3) return [];
        return raw.filter(chart => chart && chart.version === 1 && ["line", "bar"].includes(chart.type)
            && typeof chart.title === "string" && chart.title.length > 0 && chart.title.length <= 180
            && typeof chart.unit === "string" && chart.unit.length <= 100
            && Array.isArray(chart.labels) && chart.labels.length > 0 && chart.labels.length <= 40
            && chart.labels.every(label => typeof label === "string" && label.length > 0 && label.length <= 180)
            && new Set(chart.labels).size === chart.labels.length
            && Array.isArray(chart.series) && chart.series.length > 0 && chart.series.length <= 6
            && chart.series.every(row => row && typeof row.name === "string" && row.name.length > 0 && row.name.length <= 180
                && Array.isArray(row.values) && row.values.length === chart.labels.length
                && row.values.every(value => value === null || typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1e18))
            && chart.series.some(row => row.values.some(value => value !== null))
            && Array.isArray(chart.sources) && chart.sources.length > 0 && chart.sources.length <= 3
            && chart.sources.every(url => typeof url === "string" && /^https:\/\/stat\.gov\.kg\/(ru|kg)\/opendata\/category\/\d+\/$/.test(url)))
            .map(chart => ({version: 1, type: chart.type, axis: chart.axis === 'region' ? 'region' : 'period', title: chart.title, unit: chart.unit,
                labels: [...chart.labels], series: chart.series.map(row => ({name: row.name, values: [...row.values]})),
                sources: [...new Set(chart.sources)], derived: Boolean(chart.derived)}));
    }
    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function svgNode(tag, attributes, text) {
        const node = document.createElementNS(NS, tag);
        for (const [name, value] of Object.entries(attributes || {})) node.setAttribute(name, String(value));
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function scaleFor(values) {
        let min = Math.min(0, ...values), max = Math.max(0, ...values);
        if (min === max) max = min + 1;
        const raw = (max - min) / 4, magnitude = 10 ** Math.floor(Math.log10(raw));
        const step = [1, 2, 5, 10].find(value => value * magnitude >= raw) * magnitude;
        min = Math.floor(min / step) * step; max = Math.ceil(max / step) * step;
        const ticks = [];
        for (let i = 0; i <= Math.ceil((max - min) / step); i++) ticks.push(min + step * i);
        return {min, max, ticks};
    }
    function create(raw, language = "ru") {
        const chart = normalizeList([raw])[0];
        if (!chart) return element("span");
        const words = WORDS[language] || WORDS.ru;
        const locale = language === "kg" ? "ky-KG" : "ru-RU";
        const number = new Intl.NumberFormat(locale, {maximumFractionDigits: 6});
        const figure = element("figure", "stat-chart");
        figure.lang = language === "kg" ? "ky" : "ru";
        figure.appendChild(element("figcaption", "stat-chart-title", chart.title));
        if (chart.unit) figure.appendChild(element("p", "stat-chart-unit", chart.unit));
        const toolbar = element("div", "stat-chart-toolbar");
        toolbar.setAttribute("role", "group");
        toolbar.setAttribute("aria-label", chart.title);
        const viewport = element("div", "stat-chart-viewport");
        const legend = element("div", "stat-chart-legend");
        const hidden = new Set();
        let type = chart.type;
        let currentSvg;
        const typeButtons = [];
        for (const key of ["line", "bar"]) {
            const button = element("button", "stat-chart-button", words[key]);
            button.type = "button";
            button.addEventListener("click", () => {type = key; draw();});
            typeButtons.push([key, button]); toolbar.appendChild(button);
        }
        const download = element("button", "stat-chart-button stat-chart-download", words.download);
        download.type = "button";
        download.addEventListener("click", () => {
            const clone = currentSvg.cloneNode(true);
            const {width, height} = currentSvg.viewBox.baseVal;
            const rows = chart.series.map((row, index) => ({...row, index})).filter(row => !hidden.has(row.index));
            const columns = width < 500 ? 1 : 2, extra = Math.ceil(rows.length / columns) * 20 + 16;
            clone.setAttribute('viewBox', `0 0 ${width} ${height + extra}`);
            clone.setAttribute("width", String(width)); clone.setAttribute("height", String(height + extra));
            clone.querySelector('rect').setAttribute('height', String(height + extra));
            rows.forEach((row, index) => {
                const x = 24 + index % columns * width / columns, y = height + 12 + Math.floor(index / columns) * 20;
                clone.appendChild(svgNode('rect', {x, y: y - 8, width: 8, height: 8, rx: 4, fill: COLORS[row.index]}));
                const name = row.name.length > 42 ? row.name.slice(0, 39) + '…' : row.name;
                const text = svgNode('text', {x: x + 15, y, fill: '#334155', 'font-size': 11}, name);
                text.appendChild(svgNode('title', {}, row.name)); clone.appendChild(text);
            });
            const blob = new Blob([new XMLSerializer().serializeToString(clone)], {type: "image/svg+xml;charset=utf-8"});
            const url = URL.createObjectURL(blob), link = element("a");
            link.href = url; link.download = "stat-chart.svg"; document.body.appendChild(link); link.click(); link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
        toolbar.appendChild(download);
        chart.series.forEach((row, index) => {
            const button = element("button", "stat-chart-series");
            button.type = "button";
            const swatch = element("span", "stat-chart-swatch"); swatch.style.backgroundColor = COLORS[index];
            button.append(swatch, document.createTextNode(row.name));
            button.setAttribute("aria-pressed", "true");
            button.addEventListener("click", () => {
                if (hidden.has(index)) hidden.delete(index);
                else if (hidden.size < chart.series.length - 1) hidden.add(index);
                button.setAttribute("aria-pressed", String(!hidden.has(index))); draw();
            });
            legend.appendChild(button);
        });
        function draw() {
            for (const [key, button] of typeButtons) button.setAttribute("aria-pressed", String(key === type));
            const visible = chart.series.map((row, index) => ({...row, index})).filter(row => !hidden.has(row.index));
            const all = visible.flatMap(row => row.values.filter(value => value !== null));
            const range = scaleFor(all.length ? all : [0]);
            const width = Math.min(840, Math.max(280, viewport.clientWidth || 840));
            const compact = width < 500;
            const height = compact ? 330 : 420, left = compact ? 66 : 90, right = compact ? 15 : 25, top = 56, bottom = height - 90;
            const plotWidth = width - left - right, plotHeight = bottom - top;
            const svg = svgNode("svg", {class: "stat-chart-svg", viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": chart.title,
                xmlns: NS, "font-family": "Segoe UI, Arial, sans-serif", "font-size": 12, fill: "none", stroke: "none"});
            svg.appendChild(svgNode("title", {}, chart.title));
            svg.appendChild(svgNode("rect", {x: 0, y: 0, width, height, fill: "#fff"}));
            const titleLimit = Math.max(20, Math.floor((width - left - right) / (compact ? 7 : 8)));
            svg.appendChild(svgNode("text", {x: left, y: 22, fill: "#0f172a", "font-size": compact ? 12 : 15, "font-weight": 600}, chart.title.length > titleLimit ? chart.title.slice(0, titleLimit - 1) + "…" : chart.title));
            svg.appendChild(svgNode("text", {x: left, y: 42, fill: "#64748b", "font-size": 11}, chart.unit));
            const y = value => bottom - (value - range.min) / (range.max - range.min) * plotHeight;
            for (const tick of range.ticks) {
                svg.appendChild(svgNode("line", {x1: left, x2: width - right, y1: y(tick), y2: y(tick), stroke: "#e2e8f0", "stroke-width": 1}));
                svg.appendChild(svgNode("text", {x: left - 12, y: y(tick) + 4, "text-anchor": "end", fill: "#64748b", "font-size": 11}, number.format(tick)));
            }
            svg.appendChild(svgNode("line", {x1: left, x2: width - right, y1: y(0), y2: y(0), stroke: "#94a3b8", "stroke-width": 1}));
            const count = chart.labels.length;
            const x = index => type === "bar" ? left + plotWidth * (index + .5) / count
                : left + (count === 1 ? plotWidth / 2 : plotWidth * index / (count - 1));
            const every = Math.max(1, Math.ceil(count / (compact ? 4 : 10)));
            chart.labels.forEach((label, index) => {
                if (index % every && index !== count - 1) return;
                const labelLimit = compact ? 11 : 19;
                const display = label.length > labelLimit ? label.slice(0, labelLimit - 2) + "…" : label;
                const text = svgNode("text", {x: x(index), y: bottom + 24, "text-anchor": "middle", fill: "#64748b", "font-size": 11}, display);
                text.appendChild(svgNode("title", {}, label)); svg.appendChild(text);
            });
            visible.forEach((row, seriesIndex) => {
                let points = [];
                function flush() {
                    if (points.length > 1) svg.appendChild(svgNode("polyline", {points: points.join(" "), fill: "none", stroke: COLORS[row.index], "stroke-width": 2.5}));
                    points = [];
                }
                row.values.forEach((value, index) => {
                    if (value === null) {flush(); return;}
                    let mark;
                    if (type === "line") {
                        points.push(`${x(index)},${y(value)}`);
                        mark = svgNode("circle", {cx: x(index), cy: y(value), r: 4.5, fill: COLORS[row.index], stroke: "#fff", "stroke-width": 1.5});
                    } else {
                        const band = plotWidth / count * .76, barWidth = band / visible.length;
                        mark = svgNode("rect", {x: x(index) - band / 2 + seriesIndex * barWidth,
                            y: Math.min(y(value), y(0)), width: Math.max(1, barWidth - 2), height: Math.max(1, Math.abs(y(value) - y(0))), rx: 2, fill: COLORS[row.index]});
                    }
                    const description = `${row.name} · ${chart.labels[index]}: ${number.format(value)} ${chart.unit}`;
                    mark.appendChild(svgNode("title", {}, description));
                    mark.setAttribute("tabindex", "0"); mark.setAttribute("aria-label", description);
                    svg.appendChild(mark);
                });
                flush();
            });
            const sourceText = svgNode("text", {x: left, y: height - 25, fill: "#64748b", "font-size": 10}, `${words.source}: ${compact ? 'stat.gov.kg' : chart.sources[0]}`);
            sourceText.appendChild(svgNode("title", {}, chart.sources.join('\n'))); svg.appendChild(sourceText);
            currentSvg = svg; viewport.replaceChildren(svg);
        }
        figure.append(toolbar, legend, viewport);
        if (chart.series.some(row => row.values.includes(null))) figure.appendChild(element("p", "stat-chart-note", words.gaps));
        if (chart.derived) figure.appendChild(element("p", "stat-chart-note", words.derived));
        const details = element("details", "stat-chart-details");
        details.appendChild(element("summary", "", words.table));
        const tableWrap = element("div", "stat-chart-table-wrap"), table = element("table", "stat-chart-table");
        const caption = element("caption", "sr-only", `${chart.title} (${chart.unit})`); table.appendChild(caption);
        const head = element("thead"), header = element("tr");
        const axis = element("th", "", words.axis); axis.scope = "col"; header.appendChild(axis);
        for (const row of chart.series) {const th = element("th", "", row.name); th.scope = "col"; header.appendChild(th);}
        head.appendChild(header); table.appendChild(head);
        const body = element("tbody");
        chart.labels.forEach((label, index) => {
            const tr = element("tr"), th = element("th", "", label); th.scope = "row"; tr.appendChild(th);
            for (const row of chart.series) tr.appendChild(element("td", "", row.values[index] === null ? words.missing : number.format(row.values[index])));
            body.appendChild(tr);
        });
        table.appendChild(body); tableWrap.appendChild(table); details.appendChild(tableWrap); figure.appendChild(details);
        const sources = element("div", "stat-chart-sources");
        for (const url of chart.sources) {const link = element("a", "", `${words.source}: ${url}`); link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; sources.appendChild(link);}
        figure.appendChild(sources); draw();
        if (typeof ResizeObserver !== 'undefined') {
            let lastWidth = 0;
            const observer = new ResizeObserver(() => {
                if (!viewport.isConnected) {observer.disconnect(); return;}
                const width = Math.round(viewport.clientWidth);
                if (width !== lastWidth) {lastWidth = width; draw();}
            });
            observer.observe(viewport);
        }
        return figure;
    }
    const api = Object.freeze({normalizeList, create, scaleFor});
    if (typeof window !== "undefined") window.StatCharts = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
