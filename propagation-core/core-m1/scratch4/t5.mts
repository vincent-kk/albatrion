const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const run = (label: string, schema: any, load: any, ops: ((root: any) => void)[] = []) => {
  try {
    const root = R.create(schema, load);
    const out = [JSON.stringify(root.value) + ' n0=' + JSON.stringify(root.find('/t/0')?.value) + ' n1=' + JSON.stringify(root.find('/t/1')?.value)];
    for (const op of ops) { op(root); out.push(JSON.stringify(root.value)); }
    console.log(label, out.join(' -> '));
  } catch (e) { console.log(label, 'THROW', String(e).slice(0, 300)); }
};
const tup = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'number', default: 1 }, { type: 'string' }] } } };
run('empty', tup, { t: [] });
run('absent', tup, {});
run('one', tup, { t: [5] });
run('extras', tup, { t: [5, 'a', 7, 8] }, [(r) => r.find('/t').insert(0, 9)]);
