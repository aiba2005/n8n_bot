const base = $('Accept answer').first().json;
let answer = base.answer;
if (base.needsRepair) {
    const fixed = modelObject($json);
    if (fixed.error || fixed.language !== language() || typeof fixed.answer !== 'string') return failure();
    // Translation is allowed to change words, never numeric values.
    const numbers = text => (text.match(/\d+(?:[.,]\d+)?/g) || []).sort().join('|');
    if (numbers(fixed.answer) !== numbers(answer)) return failure();
    answer = fixed.answer;
}
const sources = [...new Set((base.context.sources || []).map(s => s.url))];
const label = language() === 'kg' ? 'Булак' : 'Источник';
answer += '\n\n' + sources.map(url => `${label}: ${url}`).join('\n');
return [{json: {answer, charts: base.charts || [], language: language(), context: base.context,
    ...(base.needs_clarification ? {needs_clarification: true, validation_warning: base.validation_warning} : {})}}];
