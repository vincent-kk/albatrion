import { inspect } from "node:util"; inspect.defaultOptions.breakLength = 400; inspect.defaultOptions.compact = 6; inspect.defaultOptions.depth = 5;
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
const Q = { type: 'object', properties: { a: { type: 'string', default: 'v' }, t: { type: 'string', controls: { visible: '../a === "v"' } } } };
const schemas: any[] = [
  { type: 'object', $defs: { Q }, properties: { x: { $ref: '#/$defs/Q' }, y: { $ref: '#/$defs/Q' } } },
  { type: 'object', $defs: { Q }, properties: { x: { $ref: '#/$defs/Q', title: 'X' } } },
];
for (const s of schemas) {
  const bp = blueprint(s, {});
  for (const e of bp.expressions) console.log('EXPR', { id: e.declarationId, key: e.key, host: e.hostPath, deps: e.dependencies, sp: e.schemaPath });
  const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, !!n.materializeChildren, n.declarations.map((x: any) => [x.id, x.role, x.scope, x.isInherited, x.hostPath, Object.keys(x.schema)])); for (const c of n.childEntries) { console.log(' '.repeat(d), ' entry', c.name, c.hostPath, c.declarations.map((x: any) => [x.id, x.isInherited, Object.keys(x.schema)])); show(c.node, d + 2); } };
  show(bp.root);
}
