import { packageRoot } from '../../paths.mjs';
// Started by harness/runfeat.sh from the schema-form package against the package engine.
import { join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';

import type { Operation, Result } from '../../../../src/core/engine/__tests__/step-reference/types.ts';
import { compareGate } from './trace-gate-compare.mts';
import { bareWorkload } from './feature-workloads/bare.mts';
import { cycWorkload } from './feature-workloads/cyc.mts';
import { injectWorkload } from './feature-workloads/inject.mts';
import { refWorkload } from './feature-workloads/ref.mts';
import { smallWorkload } from './feature-workloads/small.mts';
import { tupleWorkload } from './feature-workloads/tuple.mts';
import { typesWorkload } from './feature-workloads/types.mts';

const [family, seedText, opsText, ...extra] = process.argv.slice(2);
const seed = Number(seedText);
const ops = Number(opsText);
if (!family || !/^-?\d+$/.test(seedText) || !/^\d+$/.test(opsText) ||
    !Number.isSafeInteger(seed) || !Number.isSafeInteger(ops) || extra.length)
  throw Error('Usage: trace-feat.mts <family> <integer seed> <nonnegative operation count>');

const workload = family === 'union' || family === 'presence' ? typesWorkload(family, seedText)
  : family === 'inject' ? injectWorkload(seedText)
  : family === 'ref' ? refWorkload(seedText)
  : family === 'tuple' ? tupleWorkload(seedText)
  : family === 'bare' ? bareWorkload(seedText)
  : family === 'cyc' ? cycWorkload(seedText)
  : smallWorkload(family, seed);
if (!workload) throw Error(`Unknown feature family: ${family}`);

const src = join(packageRoot, 'src/core');
const ref = join(src, 'engine/__tests__/step-reference');
const { step } = await import(ref + '/step.ts');
const { readReferenceInactiveSources } = await import(ref + '/readReferenceInactiveSources.ts');
const { ajvConditionProvider } = await import(ref + '/ajvConditionProvider.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');

const { schema, initial, operation } = workload;
const reports = new Map<string, number>();
const root = buildFieldNodeTree({
  jsonSchema: schema,
  defaultValue: structuredClone(initial.value),
  context: structuredClone(initial.context),
  validationMode: 0,
  validator: createTestValidator(),
  errorReporter: { hasConsumer: () => true, report: (report: { code: string }) =>
    reports.set(report.code, (reports.get(report.code) ?? 0) + 1) },
});
const switches = { conditionProvider: ajvConditionProvider() };
let compared = 0;
let disagreements = 0;
let applied = 0;
let reference: Result | undefined;
let first: { ordinal: number; op: Operation; field: string; path: string; actual: unknown; expected: unknown } | undefined;
const referenceReports = new Map<string, number>();
let failure: Error | undefined;

/** Submit exactly the judged operation through the public node or Form binding. */
function advanceProduct(op: Operation): void {
  if ('kind' in op && op.kind === 'batch') {
    root.batch(() => { for (const write of op.writes) advanceProduct(write); });
    return;
  }
  if ('path' in op && op.path !== '' && !root.find(op.path)?.isActive) {
    // Match trace-gate: a missing public receiver is exposed by the address comparison.
    return;
  }
  applyAction(root, op);
}

/** Keep a thrown public operation visible while the interpreter consumes the same input. */
function submitPublic(op: Operation, isMount: boolean): Error | undefined {
  try {
    if (isMount) mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else advanceProduct(structuredClone(op));
  } catch (cause) {
    return new Error('Public operation threw', { cause });
  }
}

for (let ordinal = 0; ordinal <= ops; ordinal++) {
  let attempted: Operation | undefined;
  try {
    const op = attempted = ordinal === 0 ? initial : operation(path => {
      const reading = reference?.readings.get(path);
      return reading?.isLive ? reading : undefined;
    });
    if (!op) continue; // The legacy generator did not issue a verb on this attempt.
    const publicError = submitPublic(op, ordinal === 0);
    if (ordinal > 0 && !publicError) applied++;
    const next: Result = step(schema, reference?.state, structuredClone(op), switches);
    reference = next;
    // Cyclic and mixed-type legacy workloads can produce modeled diagnostics and still commit readings.
    for (const diagnostic of [next.error, ...(next.errors ?? []), ...(next.failures ?? [])]) {
      if (!diagnostic) continue;
      referenceReports.set(diagnostic.kind, (referenceReports.get(diagnostic.kind) ?? 0) + 1);
    }
    const listing = [...readReferenceInactiveSources(next.readings)];
    compareGate(root, next.readings, listing, (field, path, actual, expected) => {
      compared++;
      if (equal(actual, expected)) return;
      disagreements++;
      first ??= { ordinal, op, field, path, actual, expected };
    });
    if (publicError) throw publicError;
  } catch (error) {
    failure = new Error(`feat family=${family} seed=${seed} op=${ordinal} ${JSON.stringify(attempted)}`, { cause: error });
    break;
  }
}

if (!root.runtime.settlementState)
  throw Error('Expected one prepared native engine');
const route = 'core';
console.error(JSON.stringify({
  applied, first, productReports: Object.fromEntries(reports), referenceReports: Object.fromEntries(referenceReports),
}, (_key, value) => value === undefined ? '§undefined' : value));
console.log(`feat family=${family} seed=${seed} route=${route} ops=${ops} compared=${compared} disagreements=${disagreements}`);
if (failure) throw failure;
if (disagreements) process.exitCode = 1;
