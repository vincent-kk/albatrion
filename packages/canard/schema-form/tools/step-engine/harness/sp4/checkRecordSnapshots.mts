import { fileURLToPath as localPath } from 'node:url';
import assert from 'node:assert/strict';

const core = localPath(new URL('../../../../src/core', import.meta.url));
const { buildFieldNodeTree } = await import(core + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(core + '/surface/utils/binding/mountFieldNode.ts');
const mode = process.argv[2];
assert.ok(mode === 'named' || mode === 'numeric');
const numeric = mode === 'numeric';
const [left, right] = numeric ? ['1', '3'] : ['payload_0', 'payload_1'];
const properties = numeric
  ? JSON.parse('{"kind":{"type":"boolean","default":false},"2":{"type":"number","default":2},"__proto__":{"type":"string","default":"opaque"}}')
  : { kind: { type: 'boolean', default: false }, fixed: { type: 'number', default: 4 } };
const jsonSchema = {
  type: 'object',
  properties,
  oneOf: [left, right].map((name, index) => ({
    controls: { active: `./kind === ${Boolean(index)}` },
    properties: { [name]: { type: 'number', default: index + 1 } },
  })),
};
const root = buildFieldNodeTree({ jsonSchema, defaultValue: {}, validationMode: 0 });
mountFieldNode(root, undefined, undefined, { deferValidation: true });
const kind = root.find('/kind');
assert.ok(kind);
kind.setValue(true);
kind.setValue(false);
const keys = numeric ? ['1', '2', 'kind', '__proto__'] : ['kind', 'fixed', left];
assert.deepStrictEqual(Object.keys(root.outputValue), keys);
assert.deepStrictEqual(Object.keys(root.__childrenByName__), keys);
assert.deepStrictEqual(root.children.map((child) => child.name), keys);
assert.equal(Object.getPrototypeOf(root.__childrenByName__), null);
if (numeric) assert.equal(root.outputValue.__proto__, 'opaque');
console.log(`${mode} record snapshot pass`);
