import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../record';
import { recordInputEmission } from '../../../../record';
import type { FieldNodeWriteKind } from '../../../../types/value';
import type { FormEngine, OccurrenceRef, OperationInput } from '../../../types/engineContract/formEngine';
import type { OperationOutcome } from '../../../types/engineContract/operationOutcome';
import type { RecordBinding } from '../../types/recordBinding';
import { createRecordDelivery } from '../delivery/createRecordDelivery';
import { publishSettlementEvents } from '../delivery/publishSettlementEvents';
import { stagePublication } from '../delivery/stagePublication';
import { throwUnclaimedOperationFailures } from '../delivery/throwUnclaimedOperationFailures';
import { publishRecordChildren } from '../record/publishRecordChildren';
import { bindLifetimeRecord } from './utils/bindLifetimeRecord';
import { indexMisfitPaths } from './utils/indexMisfitPaths';
import { publishMisfitStates } from './utils/publishMisfitStates';
import { publishOutcomeReports } from './utils/publishOutcomeReports';
import { publishReadingFields } from './utils/publishReadingFields';
import { publishSourceChanges } from './utils/publishSourceChanges';
import { resetInteractionRecords } from './utils/resetInteractionRecords';
import { stageRefreshMember } from './utils/stageRefreshMember';

/**
 * Publish one operation outcome onto the records of a root (plan-3 sections 5 and 6, corrections 7 to 9), reading only
 * the contract: P0 the input emission, and for a boundary `none` whose reports are only refused values, those reports
 * before the settlement events are flushed (any other report commits, correction 9); P1 interaction resets; P3 and
 * P4 one pass in new-layout order over arriving and reloaded lifetimes (bound and entering) and changed readings,
 * installing each member whose identity differs from the reading installed last (correction I1); P5 child links of
 * those lifetimes whose `childRefs` differs by identity; P6 source changes, context, load baseline, commit number,
 * reports and misfit state; P7 staging and unclaimed failures.
 * @param target - The record the call addressed (the root for a load or a context change).
 * @param engine - The root's engine, at the outcome's boundary.
 * @param input - The operation the outcome answers.
 * @param outcome - The outcome.
 * @param binding - The root's records by lifetime.
 * @param kind - The call's write kind.
 * @param lifetime - The input lifetime of an input-origin write.
 * @throws The operation's unclaimed failures; Error for an outcome kind outside the compiled scope
 */
export function publishOperationOutcome<Self extends FieldNodeRecord<Self>>(target: Self, engine: FormEngine, input: OperationInput, outcome: OperationOutcome, binding: RecordBinding<Self>, kind: FieldNodeWriteKind, lifetime?: FieldNodeInputLifetime): void {
  if (outcome.kind !== 'settled') throw new Error(`unsupported: outcome ${outcome.kind}`);
  const root = target.rootNode;
  const runtime = root.runtime;
  if (outcome.emission) recordInputEmission(target, outcome.emission.value, lifetime);
  const delivery = createRecordDelivery(target, kind);
  if (outcome.boundary === 'none' && outcome.reports.every(({ kind: report }) => report === 'valueRefused')) {
    stageRefreshMember(delivery, engine, input, outcome, binding, lifetime);
    publishOutcomeReports(outcome.reports, delivery);
    if (!runtime.batchDepth) publishSettlementEvents(root);
    return;
  }
  if (input.kind === 'load' || input.kind === 'reset') delivery.loadScopes.add(target);
  if (outcome.interactionResets) resetInteractionRecords(binding, outcome.interactionResets, delivery);
  const entering = new Set<OccurrenceRef>([...outcome.arrivals, ...outcome.reloads]);
  const published = [...new Set<OccurrenceRef>([...entering, ...outcome.readingChanges])].sort((left, right) => left - right);
  for (const ref of published) {
    const reading = engine.read(ref)!;
    const isEntering = entering.has(ref);
    const node = isEntering ? bindLifetimeRecord(binding, ref, reading, delivery) : binding.records.get(ref)!;
    publishReadingFields(node, reading, binding.readings.get(ref), isEntering, binding, delivery);
  }
  for (const ref of published) {
    const { childRefs } = engine.read(ref)!;
    if (childRefs && binding.readings.get(ref)?.childRefs !== childRefs)
      publishRecordChildren(binding.records.get(ref)!, childRefs.map((child) => binding.records.get(child)!), delivery, true);
  }
  stageRefreshMember(delivery, engine, input, outcome, binding, lifetime);
  for (const ref of published) binding.readings.set(ref, engine.read(ref)!);
  publishSourceChanges(binding, outcome.sourceChanges, kind, delivery);
  const context = engine.context;
  if (isContextObject(context)) runtime.context = context;
  if (delivery.loadScopes.has(root)) runtime.loadBaseline = { value: root.__outputValue__ };
  runtime.commitNumber = (runtime.commitNumber ?? 0) + 1;
  publishOutcomeReports(outcome.reports, delivery);
  const warnings = publishMisfitStates(binding, engine, published, outcome.misfitNotices, kind, delivery);
  const earlier = runtime.batchDepth && runtime.pendingPublication ? (runtime.misfitRecords ?? EMPTY_ARRAY) : EMPTY_ARRAY;
  runtime.misfitRecords = warnings.length ? Object.freeze([...earlier, ...warnings]) : earlier;
  indexMisfitPaths(runtime, runtime.commitNumber);
  stagePublication(delivery);
  throwUnclaimedOperationFailures(delivery);
}

function isContextObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}
