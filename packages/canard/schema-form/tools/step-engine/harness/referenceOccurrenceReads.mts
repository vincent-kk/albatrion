import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const ref = { $ref: '#/$defs/N' };
const schema = { type: 'object', properties: { n: { type: 'number' }, tree: ref }, $defs: {
  N: { type: 'object', properties: {
    n: { type: 'number' },
    parentNumber: { type: 'number', controls: { derived: '../../n' } },
    grandchildNumber: { type: 'number', controls: { derived: '../next/next/n' } },
    next: ref,
  } },
} };

const value = { n: 20, tree: { n: 7, next: { n: 5 } } };
const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
let state;
const load = { kind: 'load', value };
const operations = [
  load, { path: '/tree/next/next', value: { n: 3, next: { n: 1 } } },
  { path: '/tree/next/next/n', value: 13 }, { path: '/tree/next/n', value: 11 },
  { path: '/n', value: 4 },
];
for (const op of operations) {
  if (op === load) mountFieldNode(root, undefined, undefined, { deferValidation: true });
  else applyAction(root, op);
  const expected = step(schema, state, op, {});
  state = expected.state;
  assert.deepEqual(root.outputValue, expected.readings.get('').output);
  for (const [path, reading] of expected.readings) {
    if (reading.isLive && path) assert.deepEqual(root.find(path)?.value, reading.value, path);
  }
}
console.log(JSON.stringify({ operations: operations.length, differing: 0 }));
