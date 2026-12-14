const assert = require('node:assert/strict');
const charts = require('./charts.js');
const example = {version: 1, type: 'line', title: 'Население', unit: 'тыс. человек', labels: ['2023', '2024', '2025'],
    series: [{name: 'Кыргызстан', values: [7000, null, 7281.8]}], sources: ['https://stat.gov.kg/ru/opendata/category/316/'], derived: false};
assert.equal(charts.normalizeList([example])[0].series[0].values[1], null);
assert.equal(charts.normalizeList([example])[0].series[0].values[2], 7281.8);
for (const value of [NaN, Infinity, '100', true, 1e300]) {
    assert.equal(charts.normalizeList([{...example, series: [{name: 'x', values: [1, value, 3]}]}]).length, 0);
}
assert.equal(charts.normalizeList([{...example, labels: ['2023']}]).length, 0);
assert.equal(charts.normalizeList([{...example, sources: ['javascript:alert(1)']}]).length, 0);
assert.equal(charts.normalizeList([{...example, sources: ['https://evil.example/data']}]).length, 0);
for (const values of [[0], [-10, 30], [1, 7281.8], [0, 1e15]]) {
    const range = charts.scaleFor(values);
    assert.ok(range.min <= Math.min(...values));
    assert.ok(range.max >= Math.max(...values));
    assert.ok(range.max > range.min);
    assert.ok(range.ticks.length < 10);
}
console.log('PASS chart normalization, missing values, unsafe payload rejection and numeric scales');
