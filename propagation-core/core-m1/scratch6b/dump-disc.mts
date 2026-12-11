import { inspect } from "node:util"; inspect.defaultOptions.breakLength = 400; inspect.defaultOptions.compact = 6; inspect.defaultOptions.depth = 5;
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
const schemas: any[] = [
  { type: 'object', controls: { discriminator: 'kind' }, properties: { kind: { type: 'string', enum: ['a', 'b'] } }, oneOf: [{ properties: { kind: { const: 'a' }, x: { type: 'string' } } }, { properties: { kind: { const: 'b' }, y: { type: 'number' } } }] },
  { type: 'object', properties: { m: { type: 'string' } }, if: { properties: { m: { const: 'a' } } }, then: { properties: { x: { type: 'string' } } }, else: { properties: { y: { type: 'number' } } } },
];
for (const s of schemas) {
  const bp = blueprint(s, {});
  for (const e of bp.expressions) console.log('EXPR', { id: e.declarationId, key: e.key, host: e.hostPath, deps: e.dependencies, sp: e.schemaPath });
  const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, n.declarations.map((x: any) => [x.id, x.role, x.scope, x.context, x.isAdmissionOnly, Object.keys(x.schema), x.gates.map((g: any) => [g.kind, g.schemaPath, g.hostEdges, g.isNegated, JSON.stringify(g.condition)])])); for (const c of n.childEntries) { console.log(' '.repeat(d), ' entry', c.name); show(c.node, d + 2); } };
  show(bp.root);
}
