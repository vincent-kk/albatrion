// Reduced cases for item 3's new-arm failures and seed 4's refusal. Usage as mini.mts.
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const J = (v: unknown) => (v === undefined ? 'undef' : JSON.stringify(v));
const make = (schema: unknown, load: unknown) => {
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: load, context: {}, validationMode: 0 });
  mountFieldNode(root);
  return root;
};
const run = (tag: string, f: () => void) => { try { f(); } catch (e) { console.log(`${tag}: THROW ${(e as Error).message.slice(0, 160)}`); } };
const tuple = { type: 'array', prefixItems: [{ type: 'number' }, { type: 'boolean' }], items: { type: 'string' } };
run('R1 root tuple write', () => { const r = make(tuple, undefined); r.setValue([2, true, 'tail']); console.log(`R1: value=${J(r.value)} children=${r.children.length}`); });
run('R1b root tuple load', () => { const r = make(tuple, [2, true]); console.log(`R1b: value=${J(r.value)}`); });
run('R1c property tuple write', () => { const r = make({ type: 'object', properties: { t: tuple } }, undefined); r.find('/t').setValue([2, true, 'tail']); console.log(`R1c: value=${J(r.value)}`); });
run('R2 whole write clears a position', () => {
  const r = make({ type: 'array', items: { type: 'number' } }, [12, 13]);
  const events: unknown[] = [];
  const kids = [...r.children];
  r.subscribe((e: any) => events.push(e.type));
  r.setValue([12, undefined]);
  console.log(`R2: output=${J(r.outputValue)} sameKids=${r.children.map((c: any, i: number) => c === kids[i])} events=${J(events)} keys=${J(r.children.map((c: any) => c.key ?? c.__itemKey__))}`);
});
run('R3 non-JSON update warning', () => {
  const r = buildFieldNodeTree({ jsonSchema: { type: 'array', items: { type: 'number' } }, defaultValue: [1, 2], context: {}, validationMode: 0 });
  mountFieldNode(r);
  r.update(1, { callback: () => {} });
  console.log(`R3: value=${J(r.value)} source=${J(r.source)}`);
});
