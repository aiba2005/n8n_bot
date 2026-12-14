const body = $json.body || {};
const message = typeof body.message === 'string' ? body.message.trim() : '';
if (!message || message.length > 2000) throw new Error('Invalid message');
let history = (Array.isArray(body.history) ? body.history : [])
    .filter(turn => turn && ['user', 'assistant'].includes(turn.role) && typeof turn.content === 'string')
    .slice(-24).map(turn => ({role: turn.role, content: turn.content.slice(0, 6000)}));
while (JSON.stringify(history).length > 24000) history = history.slice(2);
const previousContext = body.previous_context && typeof body.previous_context === 'object' && !Array.isArray(body.previous_context)
    ? body.previous_context : {};
return [{json: {
    message,
    language: body.language === 'kg' ? 'kg' : 'ru',
    session_id: body.session_id || null,
    history,
    previousContext,
    chartPreference: /без\s+график|без\s+диаграмм|только\s+текст|графи[кг]сиз|диаграммасыз|текст\s+гана|тек\s+гана\s+текст/i.test(message) ? 'text'
        : /графи[кг]|диаграмм|гистограмм|визуализ|построй|чийип/i.test(message) ? 'chart' : null,
}}];
