import { publishMisfitReadings } from './publishMisfitReadings';
import type { InstanceId } from '../../../types/address';
import { advanceLoadInteractionEpochs } from '../record/advanceLoadInteractionEpochs';
import { captureFieldNodeChange, shallowPatch } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeState } from '../../../../types/state';
import { FieldNodeWriteKind } from '../../../../types/value';
import type { SettlementInput, SettlementOutcome } from '../../../types/operation';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldReading, PublishedReadings } from '../../../types/solvedState';
import { publishInactiveRecords } from '../record/publishInactiveRecords';
import { publishRecordReadings } from '../record/publishRecordReadings';
import { publishArrayValidationMoves } from '../validation/publishArrayValidationMoves';
import { reportActiveGatedBranches } from '../warnings/reportActiveGatedBranches';
import { createRecordDelivery } from './createRecordDelivery';
import { markAutomaticSources } from './markAutomaticSources';
import { recordEmissionSources } from './recordEmissionSources';
import { readCallerFormulaRefresh } from './readCallerFormulaRefresh';
import { readTypeConflicts } from './readTypeConflicts';
import { recordOperationReports } from './recordOperationReports';
import { stagePublication } from './stagePublication';
import { throwUnclaimedOperationFailures } from './throwUnclaimedOperationFailures';

/**
 * Publish the selected endpoint and record observations for the active chain.
 * @param node - Input address in the public tree.
 * @param state - Committed sources and interaction memory for this endpoint.
 * @param instances - Bindings of public records to their current semantic lifetimes.
 * @param previous - Endpoint currently represented by the public records.
 * @param outcome - Selected endpoint and reports for this member.
 * @param kind - Caller transport for event provenance.
 * @param input - Operation whose channel determines publication metadata.
 * @param previousSnapshot - Aligned load snapshot committed before this operation.
 */
export function publishRecordOutcome<Self extends FieldNodeRecord<Self>>(
  node: Self,
  state: SettlementState,
  instances: WeakMap<object, InstanceId>,
  previous: PublishedReadings,
  outcome: Extract<SettlementOutcome, { kind: 'settled' }>,
  kind: FieldNodeWriteKind,
  input: SettlementInput,
  previousSnapshot: unknown,
): void {
  const runtime = node.rootNode.runtime;
  if (outcome.published === previous && !outcome.reports.length) {
    runtime.refreshTargets?.clear();
    return;
  }
  const delivery = createRecordDelivery(node, kind);
  if (kind === FieldNodeWriteKind.Load) delivery.loadScopes.add(node);
  if (outcome.checkpoint !== 'callerOnly' && (input.kind === 'reset' || (input.kind === 'load' && input.scope === 'formReset')))
    advanceLoadInteractionEpochs(node, input.kind === 'load', delivery);
  const target = instances.get(node);
  const targetPath =
    target === undefined ? undefined : previous.fields.get(target)?.path;
  const records = publishRecordReadings(
    state,
    previous,
    outcome.published,
    delivery,
    input.kind === 'load',
    previousSnapshot,
  );
  const readings = new Map<Self, FieldReading>();
  for (const [instance, record] of records) {
    instances.set(record, instance);
    const reading = outcome.published.fields.get(instance);
    if (reading) readings.set(record, reading);
  }
  if (outcome.automaticWrites)
    markAutomaticSources(delivery, outcome.automaticWrites);
  recordEmissionSources(
    delivery,
    state,
    outcome.published,
    instances,
    input,
    kind,
  );
  if (input.kind === 'array' && input.operation.kind !== 'update')
    publishArrayValidationMoves(delivery);
  for (const instance of readCallerFormulaRefresh(
    input,
    targetPath,
    outcome.published,
  )) {
    const record = records.get(instance);
    if (!record) continue;
    delivery.refreshPaths.add(record.path);
    delivery.changedNodes.add(record);
    if (!node.isDetached) {
      delivery.refreshPaths.add(node.path);
      delivery.changedNodes.add(node);
    }
  }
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
  const commit = (runtime.commitNumber ?? 0) + 1;
  runtime.commitNumber = commit;
  if (delivery.failures?.length && runtime.diagnostics.status !== 'degraded')
    runtime.diagnostics = {
      status: 'degraded',
      cause: delivery.cause,
      exceededBudget: delivery.exceededBudget,
      ...(delivery.iterations !== undefined && {
        iterations: delivery.iterations,
      }),
      commit,
    };
  publishMisfitReadings(delivery, readings, outcome.automaticWrites);
  reportActiveGatedBranches(delivery, readings);
  stagePublication(delivery);
  throwUnclaimedOperationFailures(delivery);
}
