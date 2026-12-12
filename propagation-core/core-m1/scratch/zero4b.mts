const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const e = process.argv[2] === 'probe' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/engine.ts')).probeEngine : (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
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
run('S10 d already -0, whole names 0', [['/o/x', 0], ['/o', { x: 0, d: 0, y: 5 }], ['/o/y', 2], ['/o/y', 3]]);
run('S11 d already -0, whole names 4', [['/o/x', 0], ['/o', { x: 0, d: 4, y: 5 }], ['/o/y', 2]]);
run('S12 d already -0, whole omits d', [['/o/x', 0], ['/o', { x: 0, y: 5 }], ['/o/y', 2]]);
run('S13 d -0, whole names -0', [['/o/x', 0], ['/o', { x: 0, d: -0, y: 5 }], ['/o/y', 2]]);
run('S14 d -0, whole x unchanged root', [['/o/x', 0], ['', { z: 3, o: { x: 0, d: 0, y: 5 } }], ['/o/y', 2]]);
