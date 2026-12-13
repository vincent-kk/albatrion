import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';
import { join } from 'node:path';


const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
let checked = 0;
for (const count of [1, 3, 12, 33]) {
  const calls = [];
  const schema = {
    type: 'object', properties: {
      rows: { type: 'array', items: { type: 'object', properties: {
        source: { type: 'number', controls: { injectTo: (value, context) => {
          calls.push([context.dataPath, value]);
          return [['../stamp', context.dataPath]];
        } } },
        stamp: { type: 'string' },
      } } },
    },
  };
  const initial = { rows: Array.from({ length: count }, (_, i) => ({ source: i + 1 })) };
  const operations = [
    { kind: 'load', value: initial },
    { kind: 'insert', path: '/rows', index: 0, value: { source: 5 } },
    { kind: 'remove', path: '/rows', index: 1 },
    { kind: 'insert', path: '/rows', index: 1, value: { source: 7 } },
    { path: '/rows/1/source', value: 12 },
    { kind: 'remove', path: '/rows', index: 0 },
    { path: '/rows/0/source', value: 7 },
    { kind: 'push', path: '/rows', value: { source: 99 } },
  ];
  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: initial, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  let previous;
  for (const [index, operation] of operations.entries()) {
    calls.length = 0;
    if (index === 0) mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else applyAction(root, operation);
    const observed = calls.splice(0).sort();
    const expected = step(schema, previous, operation, {}, index % 3);
    previous = expected.state;
    assert.equal(expected.error, undefined);
    assert.deepEqual(observed, expected.calls.map(({ path, value }) => [path, value]).sort());
    assert.deepEqual(root.outputValue, expected.readings.get('').output);
    checked++;
  }
}
console.log(JSON.stringify({ scenes: 4, operations: checked, differing: 0 }));
