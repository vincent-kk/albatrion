import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');

const ref = { $ref: '#/$defs/N' };
const schema = { type: 'object', properties: {
  go: { type: 'boolean' }, tick: { type: 'number' },
  tree: { ...ref, controls: { derived: '/go ? @.result : undefined' } },
}, $defs: { N: { type: 'object', properties: { right: ref, left: ref, n: { type: 'number' } } } } };
const binary = (depth) => depth ? { right: binary(depth - 1), left: binary(depth - 1) } : { n: 1 };
for (const depth of [3, 12]) {
  const value = { go: false, tick: 0 };
  const context = { result: binary(depth) };
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, context, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const load = { kind: 'load', value, context };
  let state;
  for (const operation of [load, { path: '/go', value: true }, { path: '/tick', value: 1 }, { path: '/go', value: false }]) {
    let error;
    try {
      if (operation === load) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, operation);
    } catch (cause) { error = cause; }
    const expected = step(schema, state, operation, {});
    state = expected.state;
    const declarations = expected.error?.members.map(({ path, schemaPath, origin }) => ({ path, schemaPath, ...(origin !== undefined && { origin }) }));
    assert.deepEqual(error?.details?.declarations, declarations);
    assert.deepEqual(root.outputValue, expected.readings.get('').output);
    const layout = new Set();
    function visit(node) {
      if (!node.isActive) return;
      layout.add(node.path);
      for (const child of node.children ?? []) visit(child);
    }
    visit(root);
    assert.deepEqual(layout, new Set([...expected.readings].filter(([, reading]) => reading.isLive).map(([path]) => path)));
  }
  console.log(JSON.stringify({ depth, operations: 4, differing: 0 }));
}
