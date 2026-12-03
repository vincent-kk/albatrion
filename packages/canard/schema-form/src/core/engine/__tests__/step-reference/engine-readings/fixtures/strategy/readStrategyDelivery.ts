import { FieldNodeEventType } from '@/schema-form/core/surface';

import type { createEngine } from '../../../../differential-probe/engine/createEngine';
import { readEngineBudgets } from '../../../../differential-probe/engine/readEngineBudgets';
import { readDiagnostics } from '../../../../differential-probe/engine/readDiagnostics';
import { readEdge } from '../../../../differential-probe/engine/readEdge';
import type { readPaths } from '../../../../differential-probe/engine/readPaths';
import { readReferenceDiagnostics } from '../../../../differential-probe/reference/readReferenceDiagnostics';
import type { readReferenceBudgets } from '../../../../fixtures/readReferenceBudgets';
import { observeEdge } from '../../../observeEdge';
import type { Result, State } from '../../../types';
import { readEngineStructuralEvents } from './readEngineStructuralEvents';
import { readReferenceStructuralEvents } from './readReferenceStructuralEvents';
import { insertInferredValueChanges } from './insertInferredValueChanges';
import { readLivenessDeliveries } from './readLivenessDeliveries';

/**
 * Keep callback order and multiplicity. Supplement callbacks with net changes
 * inferred from membership or movement.
 * @param engine - Mounted tree and its synchronous observers.
 * @param before - Paths observed at the start of this delivery window.
 * @param after - Paths observed at delivery.
 * @param previous - Reference state at the same window's entry.
 * @param result - Reference final commit and accumulated reports.
 * @param members - Independently settled reference batch members.
 * @param budget - Reference budget records resolved against each member's own declarations.
 * @param compareEngineSchema - Whether both engine endpoints have a successful baseline.
 * @param reload - Whether the outer operation reloaded the form.
 * @returns Comparable engine and reference effect channels.
 */
export function readStrategyDelivery(
  engine: ReturnType<typeof createEngine>,
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
  previous: State | undefined,
  result: Result,
  members: Parameters<typeof readReferenceDiagnostics>[0],
  budget: ReturnType<typeof readReferenceBudgets>,
  compareEngineSchema: boolean,
  reload: boolean,
) {
  const actual = readEdge(engine, before, after);
  const expected = observeEdge(previous, result);
  const subscribable = previous ? before : new Map([['', after.get('')]]);
  const values: string[] = [];
  const types: string[] = [];
  for (const { path, type } of engine.deliveries) {
    if (type & FieldNodeEventType.UpdateValue) values.push(path);
    if (type & FieldNodeEventType.UpdateJsonSchema && actual.types.has(path))
      types.push(path);
  }
  insertInferredValueChanges(values, actual.values, before, after);
  for (const path of actual.types) if (!types.includes(path)) types.push(path);
  return {
    engine: {
      ...readEngineStructuralEvents(engine.deliveries, after, compareEngineSchema),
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
      diagnostics: readDiagnostics(engine.reports),
      budget: readEngineBudgets(engine.reports),
    },
    reference: {
      ...readReferenceStructuralEvents(previous, result, reload),
      changes: expected.onChangeCount ? [result.readings.get('')?.output] : [],
      values: expected.values.filter((path) => subscribable.has(path)),
      types: expected.types.filter((path) => subscribable.has(path)),
      liveness: previous ? expected.liveness.filter((path) => path !== '') : [],
      diagnostics: readReferenceDiagnostics(members),
      budget,
    },
  };
}
