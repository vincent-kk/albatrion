import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');

const ref = { $ref: '#/$defs/node' };
const declarations = { type: 'object', properties: {
  value: { type: 'number' },
  double: { type: 'number', controls: { derived: '../value * 2' } },
} };
const scenes = {
  finite: {
    schema: { type: 'object', properties: { west: ref, east: ref }, $defs: { node: declarations } },
    value: { west: { value: 2 }, east: { value: 3 } },
    writes: [{ path: '/east/value', value: 5 }, { path: '/west/value', value: 7 }],
  },
  alias: {
    schema: { ...ref, $defs: { node: { $ref: '#/$defs/number' }, number: { ...ref, type: 'number' } } },
    value: 2,
    writes: [{ path: '', value: 7 }],
  },
  list: {
    schema: { type: 'object', properties: { tree: ref }, $defs: {
      node: { ...declarations, properties: { ...declarations.properties, kids: { type: 'array', items: ref } } },
    } },
    value: { tree: { value: 1, kids: [{ value: 2, kids: [{ value: 3 }] }] } },
    writes: [{ path: '/tree/kids/0/kids/0/value', value: 12 }, { kind: 'remove', path: '/tree/kids', index: 0 }],
  },
};

for (const [name, { schema, value, writes }] of Object.entries(scenes)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, validationMode: 0, validator: createTestValidator() });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const load = { kind: 'load', value };
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  let state;
  for (const operation of [load, ...writes]) {
    if (operation !== load) applyAction(root, operation);
    const expected = step(schema, state, operation, {});
    state = expected.state;
    const values = new Map();
    function visit(node) {
      if (!node.isActive) return;
      values.set(node.path, node.value);
      for (const entry of node.children ?? []) visit(entry);
    }
    visit(root);
    const reference = new Map([...expected.readings].filter(([, reading]) => reading.isLive).map(([path, reading]) => [path, reading.value]));
    assert.deepEqual(root.outputValue, expected.readings.get('').output, name + ' output');
    assert.deepEqual(values, reference, name + ' live readings');
  }
  console.log('reference smoke passed', name);
}
