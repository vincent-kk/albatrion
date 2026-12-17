import { clone } from '@winglet/common-utils/object';
import { getValue } from '@winglet/json/pointer';

import { readReferenceBudgets } from '../fixtures/readReferenceBudgets';
import { OutsideReferenceError } from '../step-reference/OutsideReferenceError';
import { ajvConditionProvider } from '../step-reference/ajvConditionProvider';
import { compileSchema } from '../step-reference/compileSchema';
import { same } from '../step-reference/same';
import type { State, Switches } from '../step-reference/types';
import { compareBoundary } from './comparison/compareBoundary';
import { bindInactiveResolvers } from './departures/bindInactiveResolvers';
import { observeAuthoredDepartures } from './departures/observeAuthoredDepartures';
import { createEngine } from './engine/createEngine';
import { readPaths } from './engine/readPaths';
import { runBoundary } from './engine/runBoundary';
import type { spySettlement } from './engine/spySettlement';
import { readReferenceDiagnostics } from './reference/readReferenceDiagnostics';
import { stepOperation } from './reference/stepOperation';
import { operationTimeoutMs } from './replay/limits';
import type { ReportBoundary } from './replay/limits';
import type {
  DepartureCall,
  Difference,
  ProbeForm,
  ProbeOperation,
} from './types';

/** Synchronous schema predicate compiler reused across the replay corpus. */
const conditionProvider = ajvConditionProvider();

/**
 * Replay a form through both entry points while retaining the first rejection.
 * @param form - Generated or focused authored workload.
 * @param spies - Operation-scoped engine instrumentation owned by the test.
 * @param reportBoundary - Optional external clock checkpoint before synchronous work.
 * @param timeoutMs - Allowance for one operation in both executions.
 * @returns Differences and number of attempted public operations.
 */
export function runForm(
  form: ProbeForm,
  spies: ReturnType<typeof spySettlement>,
  reportBoundary?: ReportBoundary,
  timeoutMs = operationTimeoutMs,
) {
  const differences: Difference[] = [];
  const operations: ProbeOperation[] = [
    { kind: 'load', value: form.data, context: form.context },
    ...(form.operations ?? []),
  ];
  let previous: State | undefined;
  const switches: Switches = { conditionProvider };
  let count = 0;
  const work: ReturnType<typeof spies.read>[] = [];
  const engineDepartures: DepartureCall[] = [];
  const referenceDepartures: DepartureCall[] = [];
  const model = {
    ...form,
    schema: observeAuthoredDepartures(form.schema, referenceDepartures),
  };
  reportBoundary?.(form.name, 0, 'construction');
  const engine = createEngine({
    ...form,
    schema: observeAuthoredDepartures(form.schema, engineDepartures),
  });
  try {
    const template = compileSchema(form.schema, conditionProvider);
    for (const operation of operations) {
      reportBoundary?.(form.name, count, 'engine');
      const engineStarted = performance.now();
      const before = count ? readPaths(engine.root) : new Map();
      const saved = clone(engine.root.outputValue);
      form.bindEngine?.(engine.root);
      engine.watch(engine.root);
      for (const { node } of before.values()) engine.watch(node);
      spies.begin();
      engineDepartures.length = 0;
      const actual = runBoundary(engine, operation, count === 0, clone(saved));
      if (performance.now() - engineStarted > timeoutMs)
        throw new Error(
          `Probe operation exceeded ${timeoutMs} ms: ${form.name}, operation ${count} (engine)`,
        );
      const observedWork = spies.read();
      work.push(observedWork);
      form.bindEngine?.(undefined);
      reportBoundary?.(form.name, count, 'reference');
      const started = performance.now();
      const { result, reportMembers, intermediate, members } = stepOperation(
        model,
        previous,
        operation,
        switches,
        () => {
          referenceDepartures.length = 0;
        },
      );
      if (performance.now() - started > timeoutMs)
        throw new Error(
          `Probe operation exceeded ${timeoutMs} ms: ${form.name}, operation ${count} (reference)`,
        );
      reportBoundary?.(form.name, count, 'observation');
      const after = readPaths(engine.root);
      if (count === 0 && form.inactiveResolvers)
        switches.inactiveResolvers = bindInactiveResolvers(
          form.inactiveResolvers,
          after,
          result.readings,
          engineDepartures,
          referenceDepartures,
        );
      differences.push(
        ...compareBoundary(
          count,
          'kind' in operation ? operation.kind : undefined,
          engine,
          actual,
          before,
          after,
          previous,
          result,
          reportMembers,
          intermediate,
          observedWork.handlers,
          readReferenceDiagnostics(members),
          members.flatMap(({ result }) =>
            readReferenceBudgets(result, template),
          ),
          {
            engine: engineDepartures.slice(),
            reference: referenceDepartures.slice(),
          },
          form,
        ),
      );
      if ('kind' in operation && operation.kind === 'reload-output') {
        const expectedOutput = form.compareReloadToReference
          ? result.readings.get('')?.output
          : saved;
        if (!same(expectedOutput, engine.root.outputValue))
          differences.push({
            operation: count,
            channel: 'saved output',
            path: '',
            engine: clone(engine.root.outputValue),
            reference: expectedOutput,
          });
        for (const [path, { node }] of after) {
          if (node.strategy !== 'terminal') continue;
          const projected = path === '' ? saved : getValue(saved, path);
          const value = form.compareReloadToReference
            ? result.readings.get(path)?.keptSource
            : projected;
          if (
            (form.compareReloadToReference || projected !== undefined) &&
            !same(node.source, value)
          )
            differences.push({
              operation: count,
              channel: 'saved source',
              path,
              engine: clone(node.source),
              reference: value,
            });
        }
      }
      previous = result.state;
      count++;
    }
    return { differences, operations: count, work };
  } catch (error) {
    if (!(error instanceof OutsideReferenceError)) throw error;
    return { differences, operations: count + 1, outside: error.keyword, work };
  } finally {
    form.bindEngine?.(undefined);
    for (const unwatch of engine.listeners.values()) unwatch();
  }
}
