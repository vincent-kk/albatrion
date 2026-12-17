import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory): node --import tsx [--import p5/register.mjs] batch-return.mts
// Probe 5b check A, targeted: a batch whose members return the form to its batch-start content (x: 0 -> 1 -> 0), and a
// whole write of an equal object. Prints the identity-against-structural mismatches and how often onChange ran.
const PKG = localPath(new URL('../../../..', import.meta.url));
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const identity = ((globalThis as any).__p5identity = { checks: 0, mismatches: 0, cases: [] as unknown[] });
let changes = 0;
const schema = { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' }, o: { type: 'object', properties: { a: { type: 'string' } } } } };
const root: any = buildFieldNodeTree({ jsonSchema: schema, defaultValue: { x: 0, y: 0, o: { a: 'p' }, extra: 1 }, validationMode: 0, onChange: () => changes++ });
mountFieldNode(root);
const before = root.value;
root.batch(() => { root.find('/x').setValue(1); root.find('/x').setValue(0); });
const afterBatch = root.value;
root.batch(() => { root.find('/o/a').setValue('q'); root.find('/o/a').setValue('p'); });
root.setValue({ x: 0, y: 0, o: { a: 'p' }, extra: 1 });
root.find('/o').setValue({ a: 'p' });
console.log(`batch-return ${(globalThis as any).__p5counters ? 'core' : 'product'} onChange=${changes} sameObjectAfterBatch=${before === afterBatch} checks=${identity.checks} mismatches=${identity.mismatches} value=${JSON.stringify(root.value)}`);
