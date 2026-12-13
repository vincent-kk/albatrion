import { clone } from '@winglet/common-utils/object';

import type { readReferenceBudgets } from '../../fixtures/readReferenceBudgets';
import { readReferenceEdge } from '../../fixtures/readReferenceEdge';
import { readUnreportedExit } from '../../fixtures/readUnreportedExit';
import { readReferenceInactiveSources } from '../../step-reference/readReferenceInactiveSources';
import { same } from '../../step-reference/same';
import type { MemberReport, Result, State } from '../../step-reference/types';
import type { createEngine } from '../engine/createEngine';
import { readDiagnostics } from '../engine/readDiagnostics';
import { readEdge } from '../engine/readEdge';
import { readEngineBudgets } from '../engine/readEngineBudgets';
import { readMemberReportOrder as readEngineReportOrder } from '../engine/readMemberReportOrder';
import type { readPaths } from '../engine/readPaths';
import type { runBoundary } from '../engine/runBoundary';
import { readMemberReportOrder as readReferenceReportOrder } from '../reference/readMemberReportOrder';
import type { readReferenceDiagnostics } from '../reference/readReferenceDiagnostics';
import { readReferenceReplacements } from '../reference/readReferenceReplacements';
import type {
  BatchMemberReading,
  DepartureCall,
  Difference,
  ProbeForm,
  ProbeOperation,
} from '../types';
import { valueDifferences } from './valueDifferences';

/**
 * Compare one published result and every consumer-observable path channel.
 * @param index - Boundary index in the operation log.
 * @param kind - Public operation kind, absent for an addressed write.
 * @param engine - Mounted engine and observers.
 * @param engineBoundary - Engine batch member readings.
 * @param before - Subscribable engine occurrences at operation entry.
 * @param after - Engine paths after delivery.
 * @param previous - Previous reference commit.
 * @param result - Current reference result.
 * @param reportMembers - Reference diagnostics grouped by the member that emitted them.
 * @param intermediate - Reference output and misfit read across batch member boundaries.
 * @param handlerCounts - Actual handler invocations grouped by addressed path.
 * @param diagnostics - Independently ordered reference failure records.
 * @param budgets - Reference phases and authored participants in member order.
 * @param departures - Ordered resolver invocations from both replays.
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
  reportMembers: readonly (readonly MemberReport[])[],
  intermediate: readonly BatchMemberReading[],
  handlerCounts: Readonly<Record<string, number>>,
  diagnostics: ReturnType<typeof readReferenceDiagnostics>,
  budgets: ReturnType<typeof readReferenceBudgets>,
  departures: {
    engine: readonly DepartureCall[];
    reference: readonly DepartureCall[];
  },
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
  const actualDiagnostics = readDiagnostics(engine.reports);
  compare('failure', '', actualDiagnostics, diagnostics);
  compare(
    'transport',
    '',
    readUnreportedExit(engineBoundary.exit, actualDiagnostics),
    undefined,
  );
  compare('budget', '', readEngineBudgets(engine.reports), budgets);
  compare(
    'member report order',
    '',
    engineBoundary.reportMembers.map(readEngineReportOrder),
    reportMembers.map(readReferenceReportOrder),
  );
  compare('departure order', '', departures.engine, departures.reference);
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
  const expectedEdge = readReferenceEdge(previous, result);
  const subscribable = new Set(before.keys());
  if (index === 0) subscribable.add('');
  for (const channel of ['values', 'types', 'liveness'] as const) {
    const observed = new Set(
      [...actualEdge[channel]].filter((path) =>
        channel === 'liveness'
          ? index !== 0 && path !== ''
          : subscribable.has(path),
      ),
    );
    const expected = new Set(expectedEdge[channel]);
    for (const path of new Set([...observed, ...expected]))
      compare('edge ' + channel, path, observed.has(path), expected.has(path));
  }
  compare(
    'onChange count',
    '',
    engine.changes.length,
    expectedEdge.onChangeCount,
  );
  const replacements = readReferenceReplacements(
    previous,
    result,
    !compareIdentity,
  );
  for (const path of new Set([
    ...actualEdge.replacements.keys(),
    ...replacements.keys(),
  ]))
    compare(
      'edge replacement',
      path,
      actualEdge.replacements.get(path),
      replacements.get(path),
    );
  compare(
    'onChange value',
    '',
    engine.changes,
    expectedEdge.onChangeCount ? [referenceOutput] : [],
  );
  return differences;
}
