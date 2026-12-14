const request = $('Prepare request').first().json;
const value = modelObject($json);
if (value.error) return failure(value.error === 'truncated' ? 'unavailable' : value.error);
const isKg = request.language === 'kg';
if (value.kind === 'help') return [{json: {
    language: request.language,
    answer: isKg
        ? 'Мен stat.gov.kg сайтынын жардамчысымын. Кыргызстандын расмий статистикасы боюнча суроо бериңиз.'
        : 'Я помощник stat.gov.kg. Задайте вопрос об официальной статистике Кыргызстана.',
}}];
if (value.kind === 'clarify') {
const knownTopic = Boolean(request.previousContext?.resolvedQuestion && request.previousContext?.sources?.length);
const wantsPercent = /процент|дол[яию]|пайыз|үлүш/i.test(request.message || '') || request.previousContext?.awaiting === 'denominator';
const askDenominator = knownTopic && wantsPercent;
return [{json: {
    language: request.language,
    context: askDenominator ? {...request.previousContext, awaiting: 'denominator'} : request.previousContext,
    answer: askDenominator
        ? (isKg ? 'Кайсы жалпы сандын үлүшүн эсептөө керек?' : 'От какого общего количества нужно посчитать долю?')
        : isKg
        ? 'Кайсы көрсөткүчтү жана кайсы мезгилди айтып жатканыңызды тактаңыз. Пайыз керек болсо, кайсы жалпы сандын үлүшүн эсептөө керек?'
        : 'Уточните показатель и период. Если нужны проценты: долю от какого общего количества нужно посчитать?',
}}];
}
const allowed = new Set($('Prepare router').first().json.categories.map(c => c.url));
const selected = [...new Set((Array.isArray(value.selectedUrls) ? value.selectedUrls : []).map(categoryPath).filter(p => p && allowed.has(p)))].slice(0, 3);
if (!selected.length || value.kind !== 'data') return failure();
const resolvedQuestion = typeof value.resolvedQuestion === 'string' ? value.resolvedQuestion.slice(0, 3000) : request.message;
return selected.map((path, i) => ({json: {
    language: request.language,
    resolvedQuestion,
    selectedUrl: path.replace(/^\/(ru|kg)\//, `/${request.language}/`),
}, pairedItem: {item: 0}}));
