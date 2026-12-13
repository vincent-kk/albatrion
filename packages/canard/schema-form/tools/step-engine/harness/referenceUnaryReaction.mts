import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { step } = await import(src + '/engine/__tests__/step-reference/step.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const ref = { $ref: '#/$defs/N' };

for (const receiver of ['property', 'container']) {
  const actualCalls: string[] = [];
  const check = (value) => receiver === 'property' ? value === 1 : value?.signal === 1;
  const write = (value) => check(value) ? { [receiver === 'property' ? '../next/signal' : './next/signal']: 1 } : undefined;
  const schemaFor = (observe) => {
    const handler = { controls: { injectTo: (value, context) => { observe?.(context.dataPath); return write(value); } } };
    return { type: 'object', properties: { tree: ref }, $defs: {
      N: { type: 'object', ...(receiver === 'container' && handler), properties: {
        signal: { type: 'number', ...(receiver === 'property' && handler) }, next: ref,
      } },
    } };
  };
  const value = { tree: { signal: 0 } };
  const root = buildFieldNodeTree({ jsonSchema: schemaFor((path) => actualCalls.push(path)), defaultValue: value, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const schema = schemaFor();
  const load = { kind: 'load', value };
  let state;
  let charges = 0;
  for (const op of [load, { path: '/tree/signal', value: 1 }, { path: '/tree/signal', value: 2 }]) {
    actualCalls.length = 0;
    let error;
    try {
      if (op === load) mountFieldNode(root, undefined, undefined, { deferValidation: true });
      else applyAction(root, op);
    } catch (cause) { error = cause; }
    const calls: string[] = [];
    const expected = step(schema, state, op, {}, 0, (event) => {
      if (event.kind === 'inject') calls.push(...event.calls.map(({ path }) => path));
    });
    state = expected.state;
    assert.deepEqual(error?.details?.declarations, expected.error?.members.map(({ path, schemaPath, origin }) => ({ path, schemaPath, ...(origin !== undefined && { origin }) })));
    assert.deepEqual(actualCalls, calls);
    assert.deepEqual(root.outputValue, expected.readings.get('').output);
    charges += calls.length;
  }
  console.log(JSON.stringify({ receiver, operations: 3, differing: 0, charges }));
}
