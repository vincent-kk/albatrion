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
const tup = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number', default: 5 }], items: { type: 'number' } } } };
const tup2 = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: { type: 'number' } } } };
const kids = (r: any) => (r.find('/t').children ?? []).map((c: any) => c.node ?? c);
run('T1', () => { const r = make(tup2, { t: ['p'] }); const a = r.find('/t/1'); show('T1a', r, ['/t', '/t/0', '/t/1'], ['value', 'source']); r.find('/t').setValue(['q', 2]); console.log('T1 same /t/1', r.find('/t/1') === a); show('T1b', r, ['/t', '/t/1'], ['value']); });
run('T2', () => { const r = make(tup2, { t: ['p', 2] }); const a0 = r.find('/t/0'), a1 = r.find('/t/1'); r.find('/t').clear(); console.log('T2 after clear same', r.find('/t/0') === a0, r.find('/t/1') === a1, JSON.stringify(r.find('/t').value), JSON.stringify(r.find('/t/0')?.value)); });
run('T3', () => { const r = make(tup2, { t: ['p', 2] }); const a0 = r.find('/t/0'), a1 = r.find('/t/1'); r.find('/t').setValue(null); console.log('T3 after null same', r.find('/t/0') === a0, r.find('/t/1') === a1, JSON.stringify(r.find('/t').value), JSON.stringify(r.find('/t').source)); });
run('T4', () => { const r = make(tup2, { t: ['p', 2] }); const a0 = r.find('/t/0'), a1 = r.find('/t/1'); const res = r.find('/t').pop(); console.log('T4 pop', JSON.stringify(res), 'same', r.find('/t/0') === a0, r.find('/t/1') === a1, JSON.stringify(r.find('/t').value)); });
run('T5', () => { const r = make(tup2, { t: ['p'] }); const a1 = r.find('/t/1'); const res = r.find('/t').push(7); console.log('T5 push', res, 'same', r.find('/t/1') === a1, JSON.stringify(r.find('/t').value)); });
run('T6', () => { const r = make(tup, { t: ['p'] }); show('T6', r, ['/t', '/t/1'], ['value', 'source']); });
run('T7', () => { const r = make(tup2, undefined); show('T7', r, ['', '/t', '/t/0', '/t/1'], ['value', 'source']); });
run('T8', () => { const r = make(tup2, { t: ['p', 2] }); const a0 = r.find('/t/0'); const res = r.find('/t').remove(0); console.log('T8 remove0', JSON.stringify(res), 'same0', r.find('/t/0') === a0, JSON.stringify(r.find('/t').value), !!r.find('/t/1')); });
