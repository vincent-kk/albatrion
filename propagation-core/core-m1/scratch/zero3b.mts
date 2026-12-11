const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const e = process.argv[2] === 'probe' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts')).probeEngine : (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
const s = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
const schema = { type: 'object', properties: { z: { type: 'number' }, o: { type: 'object', properties: {
  x: { type: 'number' }, d: { type: 'number', controls: { derived: '-../x * 1' } }, y: { type: 'number' } } } } };
const run = (name: string, steps: [string, unknown][]) => {
  const r = e.create(schema, { z: 0, o: { x: 1, y: 1 } });
  const out = [`${name}:`];
  const rec = (tag: string) => out.push(`  ${tag.padEnd(26)} node=${s(r.find('/o/d').value)} o.d=${s(r.find('/o').value.d)} root.o.d=${s(r.value.o.d)}`);
  rec('load x=1');
  for (const [p, v] of steps) { (p ? r.find(p) : r).setValue(v); rec(`${p || '/'}<-${JSON.stringify(v, (k, x) => Object.is(x, -0) ? '-0' : x)}`); }
  console.log(out.join('\n'));
};
run('S1 base', [['/o/x', 0], ['/o', { x: 0, d: 0, y: 1 }], ['/o/y', 2], ['/o/y', 3]]);
run('S2 no whole write', [['/o/x', 0], ['/o/y', 2], ['/o/y', 3]]);
run('S3 whole names -0', [['/o/x', 0], ['/o', { x: 0, d: -0, y: 1 }], ['/o/y', 2]]);
run('S4 whole names 7', [['/o/x', 0], ['/o', { x: 0, d: 7, y: 1 }], ['/o/y', 2]]);
run('S5 whole without d', [['/o/x', 0], ['/o', { x: 0, y: 1 }], ['/o/y', 2]]);
run('S6 whole then write x', [['/o/x', 0], ['/o', { x: 0, d: 0, y: 1 }], ['/o/x', 2], ['/o/x', 0], ['/o/y', 2]]);
run('S7 root whole', [['/o/x', 0], ['', { z: 0, o: { x: 0, d: 0, y: 1 } }], ['/o/y', 2], ['/z', 4]]);
run('S8 whole x changes', [['/o', { x: 0, d: 0, y: 1 }], ['/o/y', 2]]);
run('S9 z elsewhere', [['/o/x', 0], ['/o', { x: 0, d: 0, y: 1 }], ['/z', 2]]);
