import { inspect } from "node:util"; inspect.defaultOptions.breakLength = 400; inspect.defaultOptions.compact = 6; inspect.defaultOptions.depth = 5;
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
const schemas: any[] = [
  { type: 'object', properties: { on: { type: 'boolean' }, a: { type: 'string', default: 'x', controls: { active: '../on === true' } } } },
  { type: 'object', properties: { on: { type: 'boolean' } }, allOf: [{ controls: { active: './on === true' }, properties: { b: { type: 'number' } } }] },
  { type: 'object', properties: { on: { type: 'boolean' }, a: { type: 'string' }, b: { type: 'string' } }, controls: { fields: [{ active: './on === true', fields: ['a'] }] } },
];
for (const s of schemas) {
  const bp = blueprint(s, {});
  for (const e of bp.expressions) console.log('EXPR', { id: e.declarationId, key: e.key, host: e.hostPath, deps: e.dependencies, sp: e.schemaPath, other: Object.keys(e) });
  const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, n.declarations.map((x: any) => [x.id, x.role, x.scope, x.gates.map((g: any) => [g.kind, g.schemaPath, g.hostEdges, g.evaluationReads, typeof g.condition === 'string' ? g.condition : '?']), x.childActiveGates?.map((g: any) => g && [g.kind, g.schemaPath, g.condition])])); for (const c of n.childEntries) { console.log(' '.repeat(d), ' entry', c.name, c.declarations.map((x: any) => [x.id, x.gates.length])); show(c.node, d + 2); } };
  show(bp.root);
}
