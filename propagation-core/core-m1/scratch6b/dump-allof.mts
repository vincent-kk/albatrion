import { inspect } from "node:util"; inspect.defaultOptions.breakLength = 400; inspect.defaultOptions.compact = 6;
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
const schemas: any[] = [
  { type: 'object', properties: { a: { type: 'string' } }, allOf: [{ properties: { b: { type: 'number', default: 1 } }, required: ['b'] }, { properties: { a: { maxLength: 3, default: 'x' } } }] },
  { type: 'object', allOf: [{ properties: { a: { type: 'string', controls: { visible: '../b > 0' } } } }, { properties: { b: { type: 'number' } } }] },
];
for (const s of schemas) {
  const bp = blueprint(s, {});
  for (const e of bp.expressions) console.log({ id: e.declarationId, key: e.key, host: e.hostPath, deps: e.dependencies });
  const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, n.schemaType, n.declarations.map((x: any) => [x.id, x.role, x.scope, x.context, x.gates.length, x.ownTypes, x.isInherited, x.isValidationOnly, Object.keys(x.schema)])); for (const c of n.childEntries) { console.log(' '.repeat(d), ' entry', c.name, c.declarations.map((x: any) => x.id), c.declarations === c.node.declarations); show(c.node, d + 2); } };
  show(bp.root);
  console.log('fragments', bp.fragments?.length, Object.keys(bp));
}
