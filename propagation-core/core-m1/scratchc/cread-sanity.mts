// Sanity: the array readers of diff-arr 'cread' observe content; prints probe and reference readings after edits.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const { probeEngine } = await import(`${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const schema = { type: 'object', properties: {
  list: { type: 'array', items: { type: 'object', properties: { n0: { type: 'number' }, d1: { type: 'number', controls: { derived: '../n0 * 2' } } } } },
  cnt: { type: 'number', controls: { derived: '(../list)["length"]' } },
  first: { type: 'number', controls: { derived: '(../list)[0] === undefined ? -1 : ((../list)[0])["n0"]' } },
  sum: { type: 'number', controls: { derived: '(../list)["length"] > 1 ? ((../list)[1])["d1"] + ../cnt : 0' } },
  gl: { type: 'number', controls: { active: '(../list)["length"] > 1' } },
} };
for (const e of [probeEngine, referenceEngine]) {
  const r = e.create(schema, { list: [{ n0: 3 }], gl: 9 });
  const out = [JSON.stringify(r.value)];
  r.find('/list').push({ n0: 5 }); out.push(JSON.stringify(r.value));
  r.find('/list/1/n0').setValue(7); out.push(JSON.stringify(r.value));
  r.find('/list').remove(0); out.push(JSON.stringify(r.value));
  console.log(out.join('\n'));
}
