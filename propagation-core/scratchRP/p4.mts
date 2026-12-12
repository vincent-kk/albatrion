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
// Unit RP item 3: the engine's readOriginal per item lifetime (contract path), keys supplied as undefined kept.
const { readEngineBinding } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/settle/entries/utils/state/readEngineBinding.ts');
const orig = (r: any, p: string) => { const s = readEngineBinding(r); const v = s.engine.readOriginal(s.binding.refs.get(r.find(p))); return v === undefined ? 'undef' : JSON.stringify(Object.entries(v as object).map(([k, x]) => [k, x === undefined ? 'undef' : x])); };
const objs = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { p0: { type: 'number' }, tags: { type: 'array', items: { type: 'string' } } } } } } };
const nums = { type: 'object', properties: { nums: { type: 'array', items: { type: 'number' } } } };
run('O1', () => { const r = make(objs, { rows: [{ p1: undefined, tags: ['x'] }] }); r.find('/rows').push({ p0: undefined }); console.log('O1', orig(r, '/rows/0'), orig(r, '/rows/1')); });
run('O2', () => { const r = make(nums, { nums: [7] }); r.find('/nums').insert(0, 3); const s = readEngineBinding(r); console.log('O2', s.engine.readOriginal(s.binding.refs.get(r.find('/nums/0'))), s.engine.readOriginal(s.binding.refs.get(r.find('/nums/1')))); });
run('O3', () => { const r = make(nums, { nums: [7, 8] }); r.find('/nums').clear(); r.find('/nums').push(1); const s = readEngineBinding(r); console.log('O3', s.engine.readOriginal(s.binding.refs.get(r.find('/nums/0')))); });
