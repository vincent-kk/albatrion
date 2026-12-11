const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
const bp = blueprint({ type: 'object', required: ['a'], properties: { a: { type: 'number', default: 2 }, o: { type: 'object', required: ['x'], properties: { x: { type: 'string', nullable: true, controls: { visible: '../../a > 2', readOnly: '@.ro === true', disabled: true } }, y: { type: 'boolean', controls: { derived: '../x === "1"' } } } }, b: { type: 'integer', readOnly: true, controls: { derived: '/a + 1 + (@.k ?? 0)' } } } }, {});
console.log(Object.keys(bp), bp.capabilities);
for (const e of bp.expressions) console.log({ id: e.declarationId, key: e.key, host: e.hostPath, sp: e.schemaPath, deps: e.dependencies, f: e.evaluate.toString().slice(0, 200) });
const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, n.schemaType, n.isNullable, n.strategyCapability, n.declarations.map((x: any) => [x.id, x.role, x.scope, x.context, x.gates.length, x.ownTypes, x.strategyVote, x.hostPath, x.path])); for (const c of n.childEntries) { console.log(' '.repeat(d), ' entry', c.name, c.hostPath, c.declarations.map((x: any) => x.id), c.declarations === c.node.declarations); show(c.node, d + 2); } };
show(bp.root);
console.log(bp.dependencies);
