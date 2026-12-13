import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');

for (const earlierLayer of [false, true]) {
  const ref = { $ref: '#/$defs/N' };
  const schema = {
    type: 'object', properties: { go: { type: 'boolean' }, other: { type: 'number' }, tree: ref },
    $defs: { N: { type: 'object', properties: { signal: { type: 'number' }, kids: {
      type: 'array', items: ref,
      controls: { derived: '/go && ../signal === 1 ? @.first : /go && ../signal === 2 ? @.wide : undefined' },
    } } } },
  };
  const value = { go: false, other: 0, tree: { kids: [{ signal: earlierLayer ? 1 : 2 }] } };
  const context = { first: [{ signal: 2 }], wide: Array.from({ length: 513 }, () => ({})) };
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, context, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const load = { kind: 'load', value, context };
  let state;
  for (const op of [load, { path: '/go', value: true }, { path: '/other', value: 1 }, { path: '/go', value: false }]) {
    let error;
    try {
      if (op === load) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, op);
    } catch (cause) { error = cause; }
    const expected = step(schema, state, op, {});
    state = expected.state;
    assert.equal(error?.details?.declarations.length, expected.error?.members.length);
    assert.deepEqual(root.outputValue, expected.readings.get('').output);
    const layout = new Map();
    function visit(node) {
      if (!node.isActive) return;
      layout.set(node.path, node.value);
      for (const child of node.children ?? []) visit(child);
    }
    visit(root);
    const reference = new Map([...expected.readings].filter(([, reading]) => reading.isLive).map(([path, reading]) => [path, reading.value]));
    assert.deepEqual(layout, reference);
  }
  console.log(JSON.stringify({ earlierLayer, operations: 4, differing: 0 }));
}
