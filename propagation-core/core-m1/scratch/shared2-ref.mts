const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const e = process.argv[2] === 'reference' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/scratch/refEngine.mts')).referenceEngine : process.argv[2] === 'probe' ? (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts')).probeEngine : (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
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
const rec2 = (r: any) => JSON.stringify(r.find('/outer/h/shared')?.value);
run('Q9 multi, object written off, leaf entry sel1', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 1, shared: { x: 5 } } }], ['/outer/sel', 0]]);
run('Q9b multi, object written off, whole entry sel1', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 1, shared: { x: 5 } } }], ['/outer', { sel: 0, h: { sel: 1 } }]]);
run('Q10 multi, number written off with h.sel=1, whole entry sel0', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 1, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q12 multi, Q1 by root write', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['', { outer: { sel: 0, h: { sel: 0 } } }]]);
run('Q13 multi, off-write w/o shared, whole entry', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q14 multi, Q1 then whole entry names sel only at outer', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0 }]]);
run('Q15 multi, Q1 but entry whole h with sel 0 and q', multi, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer/sel', 0], ['/outer', { sel: 0, h: { sel: 0 } }]]);
run('Q16 single, off write then root entry', single, L, [['/outer/sel', 1], ['/outer', { h: { sel: 0, shared: 5 } }], ['/outer', { sel: 0, h: { sel: 0 } }]]);
