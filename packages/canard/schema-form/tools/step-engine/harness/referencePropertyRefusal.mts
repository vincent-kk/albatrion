import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';
import { join } from 'node:path';


const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');

const ref = { $ref: '#/$defs/N' };
const schema = {
  type: 'object',
  properties: {
    go: { type: 'boolean' },
    tick: { type: 'number' },
    tree: { ...ref, controls: { derived: '/go ? @.result : undefined' } },
  },
  $defs: { N: { type: 'object', properties: { right: ref, left: ref, n: { type: 'number' } } } },
};

/** Supply a full binary value whose derived layout exceeds the materialization budget. */
function binary(depth: number): object {
  return depth === 0 ? { n: 1 } : { right: binary(depth - 1), left: binary(depth - 1) };
}

const value = { go: false, tick: 0 };
const context = { result: binary(11) };
const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: value, context, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');

const load = { kind: 'load', value, context };
const expand = { path: '/go', value: true };
const recover = { path: '/go', value: false };
const mounted = step(schema, undefined, load, {});
const refused = step(schema, mounted.state, expand, {});
assert.equal(refused.error?.kind, 'materialize');

mountFieldNode(root, undefined, undefined, { deferValidation: true });
assert.deepEqual(root.outputValue, mounted.readings.get('').output);

const declarations = refused.error.members.map(({ path, schemaPath, origin }) => ({ path, schemaPath, origin }));
assert.throws(() => applyAction(root, expand), (error: { details?: { declarations?: unknown } }) => {
  assert.deepEqual(error.details?.declarations, declarations);
  return true;
});
assert.deepEqual(root.outputValue, refused.readings.get('').output);

const expected = step(schema, refused.state, recover, {});
assert.equal(expected.error, undefined);
assert.doesNotThrow(() => applyAction(root, recover), 'Write after a refused expansion');
assert.deepEqual(root.outputValue, expected.readings.get('').output);
console.log(JSON.stringify({ depth: 11, operations: 3, differing: 0 }));
