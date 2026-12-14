const selections = $('Parse selection').all();
const jobs = [];
for (const [i, item] of $input.all().entries()) {
    const jsonLink = dataPath(item.json.jsonLink);
    const sourcePath = categoryPath(selections[i]?.json.selectedUrl);
    if (!jsonLink || !sourcePath) continue;
    jobs.push({json: {jsonLink, sourceUrl: `https://stat.gov.kg${sourcePath}`}, pairedItem: {item: i}});
}
if (!jobs.length) return failure();
return jobs;
