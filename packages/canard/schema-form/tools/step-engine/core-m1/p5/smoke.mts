import { fileURLToPath as localPath } from 'node:url';
const PKG = localPath(new URL('../../../..', import.meta.url));
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties: { a: { type: 'number', default: 2 }, b: { type: 'number', controls: { derived: '../a + 1' } } } }, defaultValue: undefined, validationMode: 0 });
mountFieldNode(root);
console.log(JSON.stringify(root.value));
root.find('/a').setValue(5);
console.log(JSON.stringify(root.value), root.children.map((c: any) => [c.path, c.value, c.isRequired, c.isVisible]));
