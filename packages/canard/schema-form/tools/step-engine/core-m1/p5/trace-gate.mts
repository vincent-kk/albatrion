import { packageRoot } from '../../paths.mjs';
// Started by harness/rungate.sh from the schema-form package against the package engine.
import { join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import type { TraceEvent } from '../../../../src/core/engine/__tests__/step-reference/traceTypes.ts';
import type { Operation, Result } from '../../../../src/core/engine/__tests__/step-reference/types.ts';
import { compareGate } from './trace-gate-compare.mts';
import { workload } from './trace-gate-workload.mts';

const src = join(packageRoot, 'src/core');
const ref = join(src, 'engine/__tests__/step-reference');
const { step } = await import(ref + '/step.ts');
const { readReferenceInactiveSources } = await import(ref + '/readReferenceInactiveSources.ts');
const { ajvConditionProvider } = await import(ref + '/ajvConditionProvider.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');

const [seed, ops] = process.argv.slice(2).map(Number);
if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(ops) || ops < 0)
  throw Error('Usage: trace-gate.mts <integer seed> <nonnegative operation count>');
const { schema, hasCondition, initial, operation } = workload(seed);
const reports: string[] = [];
const root = buildFieldNodeTree({
  jsonSchema: schema,
  defaultValue: structuredClone(initial.value),
  context: structuredClone(initial.context),
  validationMode: 0,
  validator: createTestValidator(),
  errorReporter: { hasConsumer: () => true, report: (report: { code: string }) => reports.push(report.code) },
});
const switches = { conditionProvider: ajvConditionProvider() };
const counts: Record<string, number> = {};
const operations: Record<string, number> = {};
let compared = 0;
let disagreements = 0;
let reference: Result | undefined;
let first: { ordinal: number; op: Operation; field: string; path: string; actual: unknown; expected: unknown } | undefined;

function advanceProduct(op: Operation) {
  if ('kind' in op && op.kind === 'batch') {
    root.batch(() => { for (const write of op.writes) advanceProduct(write); });
    return;
  }
  if ('path' in op && op.path !== '' && !root.find(op.path)?.isActive) {
    // A reference-live address can be missing on the public side after a discrepancy.
    // The caller has no active receiver there. The comparison records the missing address.
    return;
  }
  applyAction(root, op);
}

function assertAcyclic(event: TraceEvent) {
  if (event.kind === 'solve' && event.loopPaths.length)
    throw Error('Generated reference loop at ' + JSON.stringify(event.loopPaths));
}

for (let ordinal = 0; ordinal <= ops; ordinal++) {
  const op: Operation = reference ? operation(ordinal, reference.readings) : initial;
  const kind = 'kind' in op ? op.kind : op.merge ? 'merge' : 'write';
  operations[kind] = (operations[kind] ?? 0) + 1;
  try {
    if (ordinal === 0) mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else advanceProduct(structuredClone(op));
    const next: Result = step(schema, reference?.state, structuredClone(op), switches, 0, assertAcyclic);
    reference = next;
    if (reference.error || reference.failures?.length)
      throw Error('Reference diagnostic ' + JSON.stringify([reference.error, reference.failures]));
    const listing = [...readReferenceInactiveSources(reference.readings)];
    compareGate(root, reference.readings, listing, (field, path, actual, expected) => {
      compared++;
      if (equal(actual, expected)) return;
      disagreements++;
      const key = `${field}@${kind}`;
      counts[key] = (counts[key] ?? 0) + 1;
      first ??= { ordinal, op, field, path, actual, expected };
    });
  } catch (error) {
    throw new Error(`gate seed=${seed} op=${ordinal} ${JSON.stringify(op)}`, { cause: error });
  }
}
if (!root.runtime.settlementState)
  throw Error('Expected one prepared native engine');
const route = 'core';
console.error(JSON.stringify({ hasCondition, operations, first, reports }, (_key, value) =>
  value === undefined ? '§undefined' : value));
console.log(`gate seed=${seed} route=${route} ops=${ops} compared=${compared} disagreements=${disagreements} byKind=${JSON.stringify(counts)}`);
if (disagreements) process.exitCode = 1;
