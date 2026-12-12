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
const obj2 = { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, s: { type: 'string' }, b: { type: 'number', default: 2 }, inner: { type: 'array', items: { type: 'number' } } } } } } };
run('P1 key order', () => show('P1', make(obj2, { rows: [{ b: 5, z: 1, a: 1 }] }), ['/rows', '/rows/0'], ['source']));
run('P2 push empty', () => { const r = make(nums, { nums: [1] }); r.find('/nums').push(); show('P2', r, ['/nums'], ['source']); });
run('P3 empty string', () => { const r = make(obj2, { rows: [{ s: '' }] }); show('P3', r, ['/rows'], ['source']); });
run('P4 nested', () => { const r = make(obj2, { rows: [{ inner: [1] }] }); r.find('/rows/0/inner').push(2); show('P4', r, ['/rows','/rows/0/inner'], ['source']); });
run('P5 misfit', () => { const r = make(nums, { nums: [1] }); r.find('/nums/0').setValue('x'); show('P5', r, ['/nums','/nums/0'], ['source','value']); });
run('P6 push obj no val', () => { const r = make(obj2, { rows: [] }); r.find('/rows').push(); show('P6', r, ['/rows','/rows/0'], ['source','value']); });
run('P7 extras key', () => { const r = make(obj2, { rows: [{ z: 1, a: 1 }] }); r.find('/rows/0/a').setValue(3); show('P7', r, ['/rows'], ['source']); });
