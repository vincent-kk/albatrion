const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const e = (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine;
const schema = { type: 'object', properties: {
  open: { type: 'number' },
  e: { type: 'object', properties: { q: { type: 'number' } } },
  box: { type: 'object', controls: { active: '../open > 0' }, properties: { x: { type: 'number' }, y: { type: 'number', controls: { derived: '../x + 1' } } } },
  z: { type: 'number', default: 7, controls: { active: '../open > 0 && @.k !== 1' } },
  w: { type: 'number', controls: { derived: '../z * 2' } },
} };
const r = e.create(schema, { open: 1, box: { x: 3 }, z: 2 }, { k: 0 });
const show = (tag: string) => {
  const parts = ['', '/e', '/box', '/box/x', '/box/y', '/z', '/w'].map((p) => { const n = p ? r.find(p) : r; return n ? `${p||'/'}=${JSON.stringify(n.value)}${n.isActive ? '' : '(off)'}` : `${p}=null`; });
  console.log(tag, parts.join(' '));
};
show('load');
r.find('/open').setValue(0); show('off');
r.setValue({ open: 0, box: { x: 9 }, z: 5 }); show('whole write inactive x z');

r.find('/open').setValue(2); show('on');
r.find('/open').setValue(0); show('off2');
r.setValue({ open: 0, e: {}, box: { x: 4 } }); show('whole omit z');
r.find('/open').setValue(1); show('on2');
r.setValue({ open: 1, box: { x: 6 } }); show('whole omit z live');
r.find('/open').setValue(0); r.find('/open').setValue(1); show('cycle');
e.setContext(r, { k: 1 }); show('ctx k=1');
e.setContext(r, { k: 0 }); show('ctx k=0');
console.log('find(/e).value', JSON.stringify(r.find('/e')?.value), 'source', JSON.stringify(r.find('/e')?.source));
