import { FormErrorCode } from '@/schema-form/errors';

import type { createEngine } from '../../../../differential-probe/engine/createEngine';
import { readDiagnostics } from '../../../../differential-probe/engine/readDiagnostics';
import { readEdge } from '../../../../differential-probe/engine/readEdge';
import type { readPaths } from '../../../../differential-probe/engine/readPaths';
import { observeEdge } from '../../../observeEdge';
import type { Result, State } from '../../../types';

/**
 * Observe the effect stream at an outer delivery, with subscription scope fixed at entry.
 * @param engine - Mounted tree and its synchronous observers.
 * @param before - Paths observed at the start of this delivery window.
 * @param after - Paths observed at delivery.
 * @param previous - Reference state at the same window's entry.
 * @param result - Reference final commit and accumulated reports.
 * @param error - Escaped synchronous error, if present.
 * @returns Comparable engine and reference effect channels.
 */
export function readStrategyDelivery(
  engine: ReturnType<typeof createEngine>,
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
  previous: State | undefined,
  result: Result,
  error: unknown,
) {
  const actual = readEdge(engine, before, after);
  const expected = observeEdge(previous, result);
  const budget = result.errors ?? (result.error ? [result.error] : []);
  const subscribable = previous ? before : new Map([['', after.get('')]]);
  return {
    engine: {
      changes: [...engine.changes],
      values: [...actual.values]
        .filter((path) => subscribable.has(path))
        .sort(),
      types: [...actual.types].filter((path) => subscribable.has(path)).sort(),
      liveness: previous ? [...actual.liveness].sort() : [],
      diagnostics: readDiagnostics(engine.reports, error),
      budget: engine.reports.flatMap(({ code, details }) =>
        code === FormErrorCode.BudgetExceeded ? [details?.phase] : [],
      ),
    },
    reference: {
      changes: expected.onChangeCount ? [result.readings.get('')?.output] : [],
      values: expected.values.filter((path) => subscribable.has(path)).sort(),
      types: expected.types.filter((path) => subscribable.has(path)).sort(),
      liveness: previous
        ? expected.liveness.filter((path) => path !== '').sort()
        : [],
      diagnostics: [
        ...budget.map(({ members }) => ({
          kind: 'budget',
          members: members.map(({ path, schemaPath }) => ({
            path,
            schemaPath,
          })),
        })),
        ...(result.failures ?? []).map(({ path, schemaPath }) => ({
          kind: 'declaration',
          members: [{ path, schemaPath }],
        })),
      ],
      budget: budget.map(({ kind }) => kind),
    },
  };
}
