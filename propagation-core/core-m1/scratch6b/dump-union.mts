import { inspect } from "node:util"; inspect.defaultOptions.breakLength = 400; inspect.defaultOptions.compact = 6; inspect.defaultOptions.depth = 4;
const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { blueprint } = await import(`${PKG}/src/core/engine/blueprint/index.ts`);
for (const s of [{ type: 'object', properties: { u: { type: ['string', 'number'] }, n: { type: ['string', 'null'] }, o: { type: ['object', 'null'], properties: { a: { type: 'string' } } } } }]) {
const bp = blueprint(s as any, {});
const show = (n: any, d = 0) => { console.log(' '.repeat(d), n.id, n.kind, n.path, n.schemaType, n.isNullable, n.authoredTypes, n.strategyCapability); for (const c of n.childEntries) show(c.node, d + 2); };
show(bp.root);
}
