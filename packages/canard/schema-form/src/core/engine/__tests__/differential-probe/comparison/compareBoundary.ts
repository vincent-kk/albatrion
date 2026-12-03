import { clone } from '@winglet/common-utils/object';

import { FormErrorCode } from '@/schema-form/errors';

import { observeEdge } from '../../step-reference/observeEdge';
import { readReferenceInactiveSources } from '../../step-reference/readReferenceInactiveSources';
import { same } from '../../step-reference/same';
import type { MemberReport, Result, State } from '../../step-reference/types';
import type { createEngine } from '../engine/createEngine';
import { readDiagnostics } from '../engine/readDiagnostics';
import { readEdge } from '../engine/readEdge';
import type { readPaths } from '../engine/readPaths';
import type { runBoundary } from '../engine/runBoundary';
import type {
  BatchMemberReading,
  Difference,
  ProbeForm,
  ProbeOperation,
} from '../types';
import { normalizeBudgetMembers } from './normalizeBudgetMembers';
import { valueDifferences } from './valueDifferences';

/**
 * Compare one published result and every consumer-observable path channel.
 * @param index - Boundary index in the operation log.
 * @param kind - Public operation kind, absent for an addressed write.
 * @param engine - Mounted engine and observers.
 * @param engineBoundary - Engine batch reads and throwable.
 * @param before - Subscribable engine occurrences at operation entry.
 * @param after - Engine paths after delivery.
 * @param previous - Previous reference commit.
 * @param result - Current reference result.
 * @param reports - Reference diagnostics in member delivery order.
 * @param intermediate - Reference output and misfit read across batch member boundaries.
 * @param handlerCounts - Actual handler invocations grouped by addressed path.
 * @param form - Form requesting identity observations.
 * @returns Observed differences, including named failures.
 */
export function compareBoundary(
  index: number,
  kind: Extract<ProbeOperation, { kind: string }>['kind'] | undefined,
  engine: ReturnType<typeof createEngine>,
  engineBoundary: ReturnType<typeof runBoundary>,
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
  previous: State | undefined,
  result: Result,
  reports: readonly MemberReport[],
  intermediate: readonly BatchMemberReading[],
  handlerCounts: Readonly<Record<string, number>>,
  form: Pick<ProbeForm, 'identityPaths'>,
): Difference[] {
  // The reference allocates fresh bookkeeping IDs on a root load.
  const compareIdentity =
    kind !== 'load' && kind !== 'reload-output' && kind !== 'form-reset';
  const differences: Difference[] = [];
  const referenceOutput = result.readings.get('')?.output;
  const compare = (
    channel: string,
    path: string,
    actual: unknown,
    expected: unknown,
  ) => {
    if (!same(actual, expected))
      differences.push({
        operation: index,
        path,
        channel,
        engine: actual,
        reference: expected,
      });
  };
  differences.push(
    ...valueDifferences(
      index,
      'output',
      '',
      after.get('')?.output,
      referenceOutput,
    ),
  );
  compare(
    'batch output',
    '',
    engineBoundary.intermediate.map(({ output }) => output),
    intermediate.map(({ output }) => output),
  );
  compare(
    'batch member misfit',
    '',
    engineBoundary.intermediate.map(({ misfit }) => misfit),
    intermediate.map(({ misfit }) => misfit),
  );
  compare('form context', '', clone(engine.root.context), result.state.context);
  const inactive = new Map(
    engine.root.inactiveValues.map(({ path, value }) => [path, clone(value)]),
  );
  const expectedInactive = readReferenceInactiveSources(result.readings);
  for (const path of new Set([...inactive.keys(), ...expectedInactive.keys()]))
    compare(
      'inactive source',
      path,
      inactive.has(path) ? { value: inactive.get(path) } : undefined,
      expectedInactive.has(path)
        ? { value: expectedInactive.get(path) }
        : undefined,
    );
  const paths = new Set([...after.keys(), ...result.readings.keys()]);
  for (const path of paths) {
    const actual = after.get(path);
    const expected = result.readings.get(path);
    compare('live', path, actual !== undefined, expected?.isLive === true);
    if (actual && expected?.isLive) {
      differences.push(
        ...valueDifferences(index, 'value', path, actual.value, expected.value),
      );
      if (actual.node.type !== 'virtual')
        compare('types', path, actual.types, expected.types);
      compare('misfit', path, actual.node.isMisfit, expected.isMisfit === true);
      compare('source', path, clone(actual.node.source), expected.keptSource);
      if (compareIdentity && form.identityPaths?.includes(path)) {
        const priorEngine = before.get(path);
        const priorModel = (
          previous?.failedReadings ?? previous?.committed
        )?.get(path);
        if (priorEngine && priorModel?.isLive)
          compare(
            'same instance',
            path,
            priorEngine.node === actual.node,
            priorModel.instance === expected.instance,
          );
      }
    }
  }
  const diagnostics: {
    kind: string;
    members: ReturnType<typeof normalizeBudgetMembers>;
  }[] = [];
  for (const report of reports) {
    if (report.kind === 'settlement')
      diagnostics.push({
        kind: 'budget',
        members: normalizeBudgetMembers(report.error.members),
      });
    else if (report.kind === 'declaration') {
      const { path, schemaPath } = report.failure;
      diagnostics.push({
        kind: 'declaration',
        members: [{ path, schemaPath }],
      });
    }
  }
  const previousReadings = compareIdentity
    ? (previous?.failedReadings ?? previous?.committed)
    : undefined;
  for (const [path, reading] of result.readings) {
    if (!reading.isLive || !reading.hasTypeConflict) continue;
    const prior = previousReadings?.get(path);
    if (prior?.hasTypeConflict && prior.instance === reading.instance) continue;
    diagnostics.push({
      kind: FormErrorCode.SharedNodeConflict,
      members: [{ path, schemaPath: reading.typeConflictSchemaPath }],
    });
  }
  compare(
    'failure',
    '',
    readDiagnostics(engine.reports, engineBoundary.error),
    diagnostics,
  );
  const calls = new Map<string, number>();
  for (const { path } of result.calls)
    calls.set(path, (calls.get(path) ?? 0) + 1);
  for (const path of new Set([...Object.keys(handlerCounts), ...calls.keys()]))
    compare(
      'handler count',
      path,
      handlerCounts[path] ?? 0,
      calls.get(path) ?? 0,
    );
  const actualEdge = readEdge(engine, before, after);
  for (const event of engine.deliveries) {
    const committed = after.get(event.path);
    if (event.reading && committed?.node === event.node)
      compare('edge reads committed', event.path, event.reading, [
        committed.value,
        committed.output,
      ]);
  }
  const expectedEdge = observeEdge(previous, result);
  const subscribable = new Set(before.keys());
  if (index === 0) subscribable.add('');
  for (const channel of ['values', 'types', 'liveness'] as const) {
    if (index === 0 && channel === 'liveness') continue;
    const observed = actualEdge[channel];
    const expected = expectedEdge[channel].filter((path) =>
      channel !== 'liveness' ? subscribable.has(path) : path !== '',
    );
    for (const path of new Set([...observed, ...expected]))
      if ((channel === 'liveness' && path !== '') || subscribable.has(path))
        compare(
          'edge ' + channel,
          path,
          observed.has(path),
          expected.includes(path),
        );
  }
  compare(
    'onChange count',
    '',
    engine.changes.length,
    expectedEdge.onChangeCount,
  );
  if (engine.changes.length === 1 && expectedEdge.onChangeCount)
    differences.push(
      ...valueDifferences(
        index,
        'onChange value',
        '',
        engine.changes[0],
        referenceOutput,
      ),
    );
  return differences;
}
