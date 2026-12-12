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
const strs = { type: 'object', properties: { s: { type: 'array', items: { type: 'string' } } } };
const objs = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } } } };
const arrs = { type: 'object', properties: { m: { type: 'array', items: { type: 'array', items: { type: 'number' } } } } };
run('Q1', () => show('Q1', make(strs, { s: ['', 'x'] }), ['/s', '/s/0'], ['value', 'outputValue']));
run('Q2', () => show('Q2', make(objs, { rows: [{}, 5] }), ['/rows', '/rows/0', '/rows/1'], ['value', 'outputValue']));
run('Q3', () => show('Q3', make(arrs, { m: [[], 'x'] }), ['/m', '/m/0', '/m/1'], ['value', 'outputValue']));
run('Q4', () => { const r = make(objs, { rows: [5, {a:1}] }); const A = r.find('/rows'); console.log('Q4 remove0', JSON.stringify(A.remove(0)), 'pop', JSON.stringify(A.pop())); });
run('Q5', () => { const r = make(strs, { s: ['', 'x'] }); const A = r.find('/s'); console.log('Q5 remove0', JSON.stringify(A.remove(0)), 'update0', JSON.stringify(A.update(0, ''))); });
