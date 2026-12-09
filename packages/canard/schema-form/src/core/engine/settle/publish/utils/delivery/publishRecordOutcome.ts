import {
  captureFieldNodeChange,
  recordInputEmission,
  shallowPatch,
} from '../../../../record';
import type {
  FieldNodeInputLifetime,
  FieldNodeRecord,
} from '../../../../record';
import { FieldNodeState } from '../../../../types/state';
import { FieldNodeWriteKind } from '../../../../types/value';
import type { InstanceId } from '../../../types/address';
import type {
  SettlementInput,
  SettlementOutcome,
} from '../../../types/operation';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldReading } from '../../../types/solvedState';
import { PublishedLoadData } from '../readings/PublishedLoadData';
import { advanceLoadInteractionEpochs } from '../record/advanceLoadInteractionEpochs';
import { publishInactiveRecords } from '../record/publishInactiveRecords';
import { publishRecordReadings } from '../record/publishRecordReadings';
import { publishArrayValidationMoves } from '../validation/publishArrayValidationMoves';
import { queueWholeValueWarning } from '../warnings/queueWholeValueWarning';
import { reportActiveGatedBranches } from '../warnings/reportActiveGatedBranches';
import { createInputScreenMember } from './createInputScreenMember';
import { createRecordDelivery } from './createRecordDelivery';
import { markAutomaticSources } from './markAutomaticSources';
import { publishMisfitReadings } from './publishMisfitReadings';
import { publishSettlementEvents } from './publishSettlementEvents';
import { readTypeConflicts } from './readTypeConflicts';
import { recordOperationReports } from './recordOperationReports';
import { stagePublication } from './stagePublication';
import { throwUnclaimedOperationFailures } from './throwUnclaimedOperationFailures';

/**
 * Publish the selected endpoint and record observations for the active chain.
 * @param node - Input address in the public tree.
 * @param state - Committed sources and interaction memory for this endpoint.
 * @param instances - Bindings of public records to their current semantic lifetimes.
 * @param before - Published and committed readings, load data and original alignment before the operation.
 * @param outcome - Selected endpoint and reports for this member.
 * @param kind - Caller transport for event provenance.
 * @param input - Operation whose channel determines publication metadata.
 * @param lifetime - Mounted input associated with an input-origin write
 */
export function publishRecordOutcome<Self extends FieldNodeRecord<Self>>(
  node: Self,
  state: SettlementState,
  instances: WeakMap<object, InstanceId>,
  before: Pick<
    SettlementState,
    'baseline' | 'diagnostic' | 'loadSnapshot' | 'originalLayout'
  >,
  outcome: Extract<SettlementOutcome, { kind: 'settled' }>,
  kind: FieldNodeWriteKind,
  input: SettlementInput,
  lifetime?: FieldNodeInputLifetime,
): void {
  const runtime = node.rootNode.runtime;
  const previous = before.diagnostic ?? before.baseline;
  const effects = outcome.memberEffects;
  if (kind === FieldNodeWriteKind.Input && effects?.emission)
    recordInputEmission(node, effects.emission.value, lifetime);
  const inputInstance =
    lifetime && kind === FieldNodeWriteKind.Input && effects?.emission
      ? instances.get(node)
      : undefined;
  const emitter =
    lifetime && inputInstance !== undefined
      ? { instance: inputInstance, lifetime }
      : undefined;
  const observesInput =
    runtime.batchDepth ||
    runtime.heldInputEmissions?.size ||
    runtime.inputEmissions?.length;
  if (
    outcome.published === previous &&
    outcome.reports.every(({ kind }) => kind === 'valueRefused')
  ) {
    for (const report of outcome.reports)
      if (report.kind === 'valueRefused')
        queueWholeValueWarning(runtime, report.path);
    const recordsTouch =
      effects &&
      (effects.addressedWrites?.size || effects.previousSources?.size) &&
      observesInput;
    if (
      recordsTouch ||
      (runtime.diagnostics.status === 'degraded' && !runtime.pendingPublication)
    )
      stagePublication(
        createRecordDelivery(node, kind),
        recordsTouch ? createInputScreenMember(effects, emitter) : undefined,
      );
    else if (!runtime.batchDepth) publishSettlementEvents(node.rootNode);
    return;
  }
  const delivery = createRecordDelivery(node, kind);
  const screen =
    effects && observesInput
      ? createInputScreenMember(effects, emitter)
      : undefined;
  if (kind === FieldNodeWriteKind.Load) delivery.loadScopes.add(node);
  if (
    outcome.checkpoint !== 'callerOnly' &&
    (input.kind === 'reset' ||
      (input.kind === 'load' && input.scope === 'formReset'))
  )
    advanceLoadInteractionEpochs(node, input.kind === 'load', delivery);
  const records = publishRecordReadings(
    state,
    previous,
    outcome.published,
    delivery,
    input.kind === 'load' && state.diagnostic === undefined
      ? before.baseline
      : undefined,
    new PublishedLoadData(
      before.loadSnapshot,
      before.originalLayout,
      before.baseline,
      before.diagnostic,
    ),
    screen,
  );
  const readings = new Map<Self, FieldReading>();
  for (const [instance, record] of records) {
    instances.set(record, instance);
    const reading = outcome.published.fields.get(instance);
    if (reading) readings.set(record, reading);
  }
  if (outcome.automaticWrites)
    markAutomaticSources(delivery, outcome.automaticWrites);
  if (input.kind === 'array' && input.operation.kind !== 'update')
    publishArrayValidationMoves(delivery);
  publishInactiveRecords(state, outcome.published, records);
  runtime.context = state.context;
  if (delivery.loadScopes.has(node.rootNode))
    runtime.loadBaseline = { value: node.rootNode.__outputValue__ };
  for (const instance of outcome.clearedInteractions) {
    const record = records.get(instance);
    if (!record) continue;
    const memory = state.memory.get(instance);
    record.__interactionEpoch__ += 1;
    record.__state__ = captureFieldNodeChange(
      record,
      '__state__',
      shallowPatch(record.__state__, {
        [FieldNodeState.Edited]: memory?.isEdited === true,
        [FieldNodeState.Touched]: memory?.isTouched === true,
      }),
    );
    delivery.changedNodes.add(record);
  }
  recordOperationReports(
    delivery,
    outcome.reports,
    readTypeConflicts(delivery, readings, previous),
    (instance) => outcome.published.fields.get(instance)?.rank,
  );
  runtime.commitNumber = (runtime.commitNumber ?? 0) + 1;
  publishMisfitReadings(
    delivery,
    readings,
    effects?.writtenPaths,
    outcome.automaticWrites,
  );
  reportActiveGatedBranches(delivery, readings);
  stagePublication(delivery, screen);
  throwUnclaimedOperationFailures(delivery);
}
