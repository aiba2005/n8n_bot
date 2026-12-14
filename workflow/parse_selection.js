const value = $json.directSelection || modelObject($json);
if (value.error) return failure(value.error === 'truncated' ? 'unavailable' : value.error);
const candidates = $('Prepare selection').first().json.candidates;
const allowed = new Set(candidates.map(c => c.url));
const selected = [...new Set((Array.isArray(value.selectedUrls) ? value.selectedUrls : []).map(categoryPath).filter(p => p && allowed.has(p)))].slice(0, 3);
if (!selected.length) return [{json: {language: language(), answer: language() === 'kg'
    ? 'Суралган көрсөткүч боюнча маалымат табылган жок. Көрсөткүчтүн атын же мезгилди тактаңыз.'
    : 'Данные по запрошенному показателю не найдены. Уточните название показателя или период.'}}];
return selected.map(path => ({json: {selectedUrl: path}, pairedItem: {item: 0}}));
