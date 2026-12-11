const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const { probeEngine: P } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/engine.ts');
const run = (label: string, schema: any, load: any, ops: ((root: any) => void)[]) => {
  try {
    for (const E of [R, P]) { const root = E.create(schema, load);
    const out = [JSON.stringify(root.value)];
    for (const op of ops) { op(root); out.push(JSON.stringify(root.value)); }
    console.log(label, out.join(" -> ")); }
  } catch (e) { console.log(label, 'THROW', String(e).slice(0, 300)); }
};
const sch = { type: 'object', properties: { s: { type: 'object', properties: { a: { type: 'number', default: 5 }, b: { type: 'number' }, d: { type: 'number', controls: { derived: '../b + 1' } } } }, t: { type: 'number' } } };
run('reset-mark', sch, { t: 1 }, [(r) => r.find('/s/a').setValue(7), (r) => r.find('/s').resetSubtree()]);
run('reset-orig', sch, { s: { a: 1, b: 2, d: 9 }, t: 1 }, [(r) => r.find('/s').setValue({ a: 3, b: 4 }), (r) => r.find('/s').resetSubtree(), (r) => r.find('/s/b').resetSubtree()]);
run('reset-leaf-default', sch, { t: 1 }, [(r) => r.find('/s/a').setValue(7), (r) => r.find('/s/a').resetSubtree()]);
run('manual', sch, { s: { b: 1 }, t: 1 }, [(r) => r.find('/s/b').setValueManual(5), (r) => r.find('/s/b').setValue(6)]);
run('batch', sch, { s: { b: 1 }, t: 1 }, [(r) => r.batch(() => { r.find('/s/b').setValue(5); r.find('/t').setValue(2); })]);
