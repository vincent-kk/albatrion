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
const tup = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: { type: 'number' } } } };
run('S1', () => { const r = make(tup, { t: ['p', 2, 3] }); const a = [0, 1, 2].map((i) => r.find(`/t/${i}`)); r.find('/t').insert(0, 'q'); show('S1', r, ['/t', '/t/0', '/t/1', '/t/2', '/t/3'], ['value', 'source']); console.log('S1 same', a.map((n, i) => [0, 1, 2, 3].map((j) => r.find(`/t/${j}`) === n).indexOf(true)).join(',')); });
run('S2', () => { const r = make(tup, { t: ['p', 2, 3] }); r.find('/t').remove(0); show('S2', r, ['/t', '/t/0', '/t/1'], ['value', 'source']); });
