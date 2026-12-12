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
const objs = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { p0: { type: 'number' }, tags: { type: 'array', items: { type: 'string' } } } } } } };
run('O1', () => { const r = make(objs, { rows: [{ p1: undefined, tags: ['x'] }] }); const A = r.find('/rows'); A.push({ p0: undefined }); console.log('O1', JSON.stringify(Object.entries(r.find('/rows/0').defaultValue)), JSON.stringify(Object.entries(r.find('/rows/1').defaultValue ?? {}))); });
