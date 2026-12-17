import { packageRoot } from '../paths.mjs';
import { join } from 'node:path';
import type { Operation, Result } from '../../../src/core/engine/__tests__/step-reference/types.ts';

import { workload } from '../core-m1/p5/trace-gate-workload.mts';

const [arm, seedText] = process.argv.slice(2);
const seed = Number(seedText);
if ((arm !== 'contract' && arm !== 'product') || !Number.isSafeInteger(seed))
  throw Error('Usage: gateObjectOrder.mts <contract|product> <seed>');

const source = join(packageRoot, 'src/core');
const referencePath = join(source, 'engine/__tests__/step-reference');
const { step } = await import(referencePath + '/step.ts');
const { ajvConditionProvider } = await import(referencePath + '/ajvConditionProvider.ts');
const { buildFieldNodeTree } = await import(source + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(source + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(source + '/__tests__/fixtures/createTestValidator.ts');

const { schema, initial, operation } = workload(seed);
const switches = { conditionProvider: ajvConditionProvider() };
const root = buildFieldNodeTree({
  jsonSchema: schema,
  defaultValue: structuredClone(initial.value),
  context: structuredClone(initial.context),
  validationMode: 0,
  validator: createTestValidator(),
});

type Node = {
  readonly path: string;
  readonly isActive: boolean;
  readonly value: unknown;
  readonly children?: readonly Node[] | null;
};
type Reading = readonly [path: string, keys: string[]];

/**
 * Read the key order of every live node holding an ordinary object value.
 * @param boundaryRoot - The root at the published boundary.
 * @returns Readings sorted by address, with each object's own keys in observation order.
 */
function readKeys(boundaryRoot: Node): Reading[] {
  const readings: Reading[] = [];
  const pending: Node[] = [boundaryRoot];
  while (pending.length) {
    const node = pending.pop()!;
    if (node.isActive) {
      const value = node.value;
      if (value && typeof value === 'object' && !Array.isArray(value))
        readings.push([node.path, Object.keys(value)]);
    }
    for (const child of node.children ?? []) pending.push(child);
  }
  return readings.sort(([left], [right]) => left.localeCompare(right));
}

/**
 * Replay one operation from the shared gate workload through the public node API.
 * @param op - The current operation chosen by the independent reference.
 */
function advance(op: Operation): void {
  if ('kind' in op && op.kind === 'batch') {
    root.batch(() => { for (const write of op.writes) advance(write); });
    return;
  }
  if ('path' in op && op.path !== '' && !root.find(op.path)?.isActive) return;
  applyAction(root, op);
}

let reference: Result | undefined;
for (let ordinal = 0; ordinal <= 300; ordinal++) {
  const op = reference ? operation(ordinal, reference.readings) : initial;
  if (ordinal === 0) mountFieldNode(root, undefined, undefined, { deferValidation: true });
  else advance(structuredClone(op));
  reference = step(schema, reference?.state, structuredClone(op), switches);
  if (reference.error || reference.failures?.length) throw Error('Unserved reference boundary ' + ordinal);
  console.log(JSON.stringify({ ordinal, readings: readKeys(root) }));
}

if (!root.runtime.settlementState)
  throw Error('Object key order probe did not use a prepared native root');
