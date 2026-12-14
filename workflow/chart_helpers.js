// Chart values are always resolved from fetched facts, never supplied by a model.
function requestedChartPeriods(question) {
    const years = [...new Set((String(question).match(/(?:19|20)\d{2}/g) || []))];
    const range = /(?:19|20)\d{2}(?:\s*г(?:ода|од|\.|оду)?)?\s*(?:[-–—]|по|до)\s*(?:19|20)\d{2}/i.test(question)
        || /чейин/i.test(question);
    if (years.length === 2 && range) {
        const lo = Math.min(...years.map(Number)), hi = Math.max(...years.map(Number));
        return Array.from({length: hi - lo + 1}, (_, i) => String(lo + i));
    }
    return years.slice(0, 40);
}

function defaultChartPlans(prepared) {
    const periods = prepared.chartPeriods || [];
    const question = String(prepared.chartQuestion || '').toLowerCase();
    const regions = [
        ['бишкек', /бишкек/i], ['ош', /(?:^|\s)(?:г\.?\s*)?ош(?:\s|$)|ош\s*шаар/i],
        ['баткен', /баткен/i], ['жалал', /джалал|жалал/i], ['ыс', /иссык|ысык/i],
        ['нарын', /нарын/i], ['талас', /талас/i], ['чуй', /чуй|чүй/i],
    ];
    const region = regions.find(([, pattern]) => pattern.test(question));
    return prepared.datasets.slice(0, 3).map(dataset => {
        let rows = dataset.rows;
        if (region) rows = rows.filter(row => region[1].test(row.title));
        else {
            const national = rows.filter(row => /кыргыз.*респуб|киргиз.*респуб/i.test(row.title));
            if (national.length) rows = national;
            else rows = rows.slice(0, 6);
        }
        return {type: 'line', axis: 'period', title: dataset.title,
            series: rows.slice(0, 6).map(row => ({refs: row.values
                .filter(value => value.value !== null && (!periods.length || periods.includes(value.period)))
                .sort((a, b) => a.period.localeCompare(b.period, 'ru', {numeric: true}))
                .slice(-40).map(value => value.ref)})).filter(series => series.refs.length)};
    }).filter(plan => plan.series.length);
}

function buildVerifiedCharts(plans, prepared) {
    if (!Array.isArray(plans) || plans.length > 3) throw new Error('invalid chart count');
    const periods = prepared.chartPeriods || [];
    return plans.map(plan => {
        if (!plan || !['period', 'region'].includes(plan.axis) || !['line', 'bar'].includes(plan.type)
            || !Array.isArray(plan.series) || !plan.series.length || plan.series.length > 6) throw new Error('invalid chart plan');
        const sources = new Set(), units = new Set(), labels = new Set();
        let derived = false;
        const series = plan.series.map(selection => {
            if (!Array.isArray(selection.refs) || !selection.refs.length || selection.refs.length > 40
                || new Set(selection.refs).size !== selection.refs.length) throw new Error('invalid chart refs');
            const facts = selection.refs.map(ref => prepared.facts[ref]);
            if (facts.some(fact => !fact || !Number.isFinite(fact.value))) throw new Error('unknown chart ref');
            if (facts.some(fact => periods.length && !periods.includes(fact.period))) throw new Error('chart period differs from question');
            if (plan.axis === 'period' && new Set(facts.map(fact => fact.rowId)).size !== 1) throw new Error('one time series must represent one row');
            if (plan.axis === 'region' && new Set(facts.map(fact => fact.period)).size !== 1) throw new Error('regions must use the same period');
            const values = new Map();
            for (const fact of facts) {
                const key = plan.axis === 'period' ? fact.period : fact.rowTitle;
                if (values.has(key)) throw new Error('duplicate chart point');
                values.set(key, fact.value);
                labels.add(key); units.add(fact.unit);
                for (const source of fact.sourceUrls || [fact.sourceUrl]) sources.add(source);
                derived ||= Boolean(fact.derived);
            }
            return {name: plan.axis === 'period' ? facts[0].rowTitle : `${facts[0].datasetTitle} · ${facts[0].period}`, values};
        });
        if (units.size !== 1 || labels.size > 40) throw new Error('incompatible chart units or excessive points');
        const ordered = plan.axis === 'period'
            ? (periods.length ? periods : [...labels].sort((a, b) => a.localeCompare(b, 'ru', {numeric: true})))
            : [...labels];
        const title = String(plan.title || prepared.datasets[0]?.title || '').trim().slice(0, 180);
        if (ordered.length > 40) throw new Error('too many chart periods');
        return {version: 1, axis: plan.axis, type: plan.axis === 'region' || ordered.length === 1 ? 'bar' : plan.type,
            title, unit: [...units][0], labels: ordered,
            series: series.map(row => ({name: row.name.slice(0, 160), values: ordered.map(label => row.values.get(label) ?? null)})),
            sources: [...sources], derived};
    });
}

function summarizeVerifiedCharts(charts, lang) {
    const kg = lang === 'kg';
    const number = new Intl.NumberFormat(kg ? 'ky-KG' : 'ru-RU', {maximumFractionDigits: 2});
    const sections = [];
    for (const chart of charts) {
        const lines = [chart.title];
        for (const series of chart.series) {
            const points = series.values.map((value, index) => ({value, label: chart.labels[index], index})).filter(point => point.value !== null);
            if (!points.length) continue;
            const first = points[0], last = points[points.length - 1];
            const min = points.reduce((best, point) => point.value < best.value ? point : best);
            const max = points.reduce((best, point) => point.value > best.value ? point : best);
            if (chart.axis === 'region') {
                lines.push(`${series.name}: ${kg ? 'эң жогорку маани' : 'максимум'} — ${max.label}: ${number.format(max.value)} ${chart.unit}; ${kg ? 'эң төмөнкү маани' : 'минимум'} — ${min.label}: ${number.format(min.value)} ${chart.unit}.`);
                continue;
            }
            lines.push(`${series.name}: ${first.label} — ${number.format(first.value)} ${chart.unit}${points.length > 1 ? `; ${last.label} — ${number.format(last.value)} ${chart.unit}` : ''}.`);
            if (points.length > 1) {
                const delta = last.value - first.value;
                const change = delta > 0 ? (kg ? 'Өсүш' : 'Рост') : delta < 0 ? (kg ? 'Азайуу' : 'Снижение') : (kg ? 'Өзгөргөн жок' : 'Без изменений');
                const percent = first.value > 0 ? ` (${number.format(Math.abs(delta) / first.value * 100)}%)` : '';
                const deltaUnit = chart.unit === '%' ? (kg ? 'пайыздык пункт' : 'п.п.') : chart.unit;
                lines.push(`${change}: ${number.format(Math.abs(delta))} ${deltaUnit}${percent}.`);
                const runs = [];
                for (let i = 1; i < series.values.length; i++) {
                    if (series.values[i - 1] === null || series.values[i] === null) continue;
                    const direction = Math.sign(series.values[i] - series.values[i - 1]);
                    const previous = runs[runs.length - 1];
                    if (previous && previous.direction === direction && previous.end === i - 1) previous.end = i;
                    else runs.push({direction, start: i - 1, end: i});
                }
                if (runs.length > 1 && runs.length <= 4) lines.push(runs.map(run => `${run.direction > 0 ? (kg ? 'Өсүш' : 'Рост') : run.direction < 0 ? (kg ? 'Азайуу' : 'Снижение') : (kg ? 'Өзгөрүүсүз' : 'Без изменений')}: ${chart.labels[run.start]}–${chart.labels[run.end]}`).join('; ') + '.');
                lines.push(`${kg ? 'Минимум' : 'Минимум'}: ${number.format(min.value)} (${min.label}); ${kg ? 'максимум' : 'максимум'}: ${number.format(max.value)} (${max.label}).`);
            }
        }
        if (chart.series.some(series => series.values.includes(null))) lines.push(kg ? 'Айрым мезгилдер боюнча маалымат жок; боштуктар нөл эмес.' : 'По отдельным периодам данных нет; пропуски не означают ноль.');
        sections.push(lines.join('\n'));
    }
    return sections.join('\n\n');
}
