// Reduced cases for the array comparison. Usage (verify schema-form dir):
//   node --import tsx [--import harness/register.mjs] mini.mts
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const J = (v: unknown) => (v === undefined ? 'undef' : JSON.stringify(v));
const make = (schema: unknown, load: unknown) => {
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: load, context: {}, validationMode: 0 });
  mountFieldNode(root);
  return root;
};
const show = (tag: string, root: any, paths: string[], keys: string[]) => {
  const parts = paths.map((p) => { const n = p === '' ? root : root.find(p); return `${p}{${keys.map((k) => `${k}=${n ? J(n[k]) : 'nonode'}`).join(' ')}}`; });
  console.log(`${tag}: ${parts.join(' ')}`);
};
const run = (tag: string, f: () => void) => { try { f(); } catch (e) { console.log(`${tag}: THROW ${(e as Error).message.slice(0, 160)}`); } };
const obj = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number', default: 2 } } } } } };
const der = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number', controls: { derived: '(../a ?? 1) * 2' } } } } } } };
const nums = { type: 'object', properties: { nums: { type: 'array', items: { type: 'number' } } } };
const tup = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: { type: 'number' } } } };
run('C1 default in item, load', () => show('C1', make(obj, { rows: [{ a: 1 }] }), ['', '/rows', '/rows/0', '/rows/0/b'], ['source', 'value']));
run('C1b derived in item, load', () => show('C1b', make(der, { rows: [{ a: 1 }] }), ['/rows', '/rows/0', '/rows/0/b'], ['source', 'value']));
run('C1c push', () => { const r = make(obj, { rows: [] }); r.find('/rows').push({ a: 3 }); show('C1c', r, ['/rows', '/rows/0'], ['source']); });
run('C1d leaf write in item', () => { const r = make(obj, { rows: [{ a: 1, b: 5 }] }); r.find('/rows/0/a').setValue(9); show('C1d', r, ['/rows', '/rows/0', '/rows/0/a'], ['source']); });
run('C3 scalar item undefined', () => { const r = make(nums, { nums: [1] }); r.find('/nums').push(); show('C3', r, ['/nums', '/nums/1'], ['value', 'outputValue']); });
run('C3b misfit item', () => show('C3b', make(nums, { nums: ['x'] }), ['/nums', '/nums/0'], ['value', 'outputValue', 'isMisfit']));
run('C4 results', () => {
  const r = make(nums, { nums: [] });
  const n = r.find('/nums');
  console.log(`C4: pop(empty)=${J(n.pop())} update(3,1)=${J(n.update(3, 1))} remove(3)=${J(n.remove(3))} push(1)=${J(n.push(1))} update(0,'true')=${J(n.update(0, 'true'))} remove(0)=${J(n.remove(0))}`);
  n.push(); console.log(`C4b: after push() pop()=${J(n.pop())}`);
});
run('C4c object results', () => { const r = make(obj, { rows: [{ a: 1 }] }); const n = r.find('/rows'); console.log(`C4c: update(0,{a:4})=${J(n.update(0, { a: 4 }))} pop()=${J(n.pop())}`); });
run('C5 default after whole write', () => { const r = make(obj, { rows: [{ a: 1 }] }); r.find('/rows').setValue([{ a: 2 }]); show('C5', r, ['/rows', '/rows/0', '/rows/0/a'], ['defaultValue']); });
run('C5b default after insert', () => { const r = make(nums, { nums: [7] }); r.find('/nums').insert(0, 3); show('C5b', r, ['/nums/0', '/nums/1'], ['defaultValue', 'value']); });
run('C5c default after push to empty load', () => { const r = make(nums, { nums: [7, 8] }); r.find('/nums').clear(); r.find('/nums').push(1); show('C5c', r, ['/nums/0'], ['defaultValue']); });
run('C6 tuple vacated', () => { const r = make(tup, { t: ['p', 2, 3] }); r.find('/t').setValue(null); show('C6', r, ['', '/t'], ['value']); });
run('C6b tuple clear', () => { const r = make(tup, { t: ['p', 2] }); r.find('/t').clear(); show('C6b', r, ['/t'], ['value']); });
run('C6c tuple mount short', () => show('C6c', make(tup, { t: ['p'] }), ['/t', '/t/1'], ['value', 'outputValue']));
