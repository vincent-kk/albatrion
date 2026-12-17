import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');

const ref = { $ref: '#/$defs/L' };
const schema = { type: 'object', properties: {
  go: { type: 'boolean' },
  tree: { ...ref, controls: { derived: '/go ? @.result : undefined' } },
}, $defs: { L: { type: 'array', items: ref } } };
for (const width of [2, 512, 513]) {
  const value = { go: false, tree: [] };
  const context = { result: [Array.from({ length: width }, () => [])] };
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, context, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const load = { kind: 'load', value, context };
  let state;
  for (const op of [load, { path: '/go', value: true }, { path: '/go', value: false }]) {
    let error;
    try {
      if (op === load) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, op);
    } catch (cause) { error = cause; }
    const expected = step(schema, state, op, {});
    state = expected.state;
    assert.equal(error?.details?.declarations.length, expected.error?.members.length, 'nested formula demand');
    assert.deepEqual(root.outputValue, expected.readings.get('').output);
    const publicPaths = [];
    function visit(node) {
      if (!node.isActive) return;
      publicPaths.push(node.path);
      for (const child of node.children ?? []) visit(child);
    }
    visit(root);
    assert.deepEqual(publicPaths.toSorted(), [...expected.readings].filter(([, reporting]) => reporting.isLive).map(([path]) => path).toSorted());
  }
  console.log(JSON.stringify({ width, operations: 3, differing: 0 }));
}
