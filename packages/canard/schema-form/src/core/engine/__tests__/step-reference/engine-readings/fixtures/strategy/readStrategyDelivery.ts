import { FieldNodeEventType } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { createEngine } from '../../../../differential-probe/engine/createEngine';
import { readDiagnostics } from '../../../../differential-probe/engine/readDiagnostics';
import { readEdge } from '../../../../differential-probe/engine/readEdge';
import type { readPaths } from '../../../../differential-probe/engine/readPaths';
import { observeEdge } from '../../../observeEdge';
import type { Result, State } from '../../../types';
import { readLivenessDeliveries } from './readLivenessDeliveries';
import { insertInferredValueChanges } from './insertInferredValueChanges';
import type { StrategyMode } from './types';

/**
 * Keep callback order and multiplicity. Supplement callbacks with net changes
 * inferred from membership or movement.
 * @param engine - Mounted tree and its synchronous observers.
 * @param before - Paths observed at the start of this delivery window.
 * @param after - Paths observed at delivery.
 * @param previous - Reference state at the same window's entry.
 * @param result - Reference final commit and accumulated reports.
 * @param error - Escaped synchronous error, if present.
 * @param mode - Whether this comparison uses selected endpoint delivery.
 * @returns Comparable engine and reference effect channels.
 */
export function readStrategyDelivery(
  engine: ReturnType<typeof createEngine>,
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
  previous: State | undefined,
  result: Result,
  error: unknown,
  mode: StrategyMode,
) {
  const actual = readEdge(engine, before, after);
  const expected = observeEdge(previous, result);
  const budget = result.errors ?? (result.error ? [result.error] : []);
  const subscribable = previous ? before : new Map([['', after.get('')]]);
  const values: string[] = [];
  const types: string[] = [];
  for (const { path, type } of engine.deliveries) {
    if (type & FieldNodeEventType.UpdateValue) values.push(path);
    if (type & FieldNodeEventType.UpdateJsonSchema && actual.types.has(path))
      types.push(path);
  }
  if (mode === 'selected')
    insertInferredValueChanges(values, actual.values, before.keys());
  else
    for (const path of actual.values)
      if (!values.includes(path)) values.push(path);
  for (const path of actual.types) if (!types.includes(path)) types.push(path);
  return {
    engine: {
      changes: [...engine.changes],
      values: values.filter((path) => subscribable.has(path)),
      types: types.filter((path) => subscribable.has(path)),
      liveness: previous
        ? readLivenessDeliveries(
            engine.deliveries,
            before,
            after,
            actual.liveness,
          )
        : [],
      diagnostics: readDiagnostics(engine.reports, error),
      budget: engine.reports.flatMap(({ code, details }) =>
        code === FormErrorCode.BudgetExceeded ? [details?.phase] : [],
      ),
    },
    reference: {
      changes: expected.onChangeCount ? [result.readings.get('')?.output] : [],
      values: expected.values.filter((path) => subscribable.has(path)),
      types: expected.types.filter((path) => subscribable.has(path)),
      liveness: previous ? expected.liveness.filter((path) => path !== '') : [],
      diagnostics: [
        ...budget.map(({ members }) => ({
          kind: 'budget',
          members: members.map(({ path, schemaPath }) => ({
            path,
            schemaPath,
          })),
        })),
        ...(result.failures ?? []).map((failure) => ({
          kind: 'code' in failure ? failure.code : 'declaration',
          members: [{ path: failure.path, schemaPath: failure.schemaPath }],
        })),
      ],
      budget: budget.map(({ kind }) => kind),
    },
  };
}
