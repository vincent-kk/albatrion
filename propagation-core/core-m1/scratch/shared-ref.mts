const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const e = process.argv[2] === 'reference' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/scratch/refEngine.mts')).referenceEngine : process.argv[2] === 'probe' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/engine.ts')).probeEngine : (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
const multi = { type: 'object', properties: { sel: { type: 'number' } }, oneOf: [
  { controls: { active: './sel === 0' }, properties: { shared: { type: 'number' } } },
  { controls: { active: './sel === 1' }, properties: { shared: { type: 'object', properties: { x: { type: 'number' } } } } }] };
const single = { type: 'object', properties: { sel: { type: 'number' } }, oneOf: [
  { controls: { active: './sel === 0' }, properties: { shared: { type: 'number' } } },
  { controls: { active: './sel === 1' }, properties: { other: { type: 'number' } } }] };
const outer = (inner: object) => ({ type: 'object', properties: { outer: { type: 'object', properties: { sel: { type: 'number' } }, oneOf: [
  { controls: { active: './sel === 0' }, properties: { h: inner } }, { controls: { active: './sel === 1' }, properties: { q: { type: 'number' } } }] } } });
const run = (name: string, inner: object, load: unknown, steps: [string, unknown][]) => {
  const r = e.create(outer(inner), load);
  const out = [`${name}:`];
  const rec = (tag: string) => { const n = r.find('/outer/h/shared'); out.push(`  ${tag.padEnd(44)} shared=${n ? JSON.stringify(n.value) ?? 'undefined' : '(none)'} root=${JSON.stringify(r.value)}`); };
  rec('load');
  for (const [p, v] of steps) { (p ? r.find(p) : r).setValue(v); rec(`${p || '/'}<-${JSON.stringify(v)}`); }
  console.log(out.join('\n'));
};
const L = { outer: { sel: 0, h: { sel: 0, shared: 1 } } };
run('Q1 multi, write while off, whole entry w/o shared', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q2 multi, write while off, leaf entry', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer/sel', 0]]);
run('Q3 single, write while off, whole entry w/o shared', single, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q4 multi, whole entry names shared', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0, shared: 7 } }]]);
run('Q5 multi, no write while off, whole entry w/o shared', multi, L, [['/outer/sel', 1], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q6 single, no write while off, whole entry w/o shared', single, L, [['/outer/sel', 1], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q7 multi, h never live, write then whole entry w/o', multi, { outer: { sel: 1 } }, [['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q8 multi, object held then number written off', multi, { outer: { sel: 0, h: { sel: 1, shared: { x: 2 } } } }, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer/sel', 0]]);
