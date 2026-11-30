import { captureFieldNodeChange, shallowPatch } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeState } from '../../../../types/state';
import { FieldNodeWriteKind } from '../../../../types/value';
import type { SettlementInput, SettlementOutcome } from '../../../types/operation';
import type { PublishedReadings } from '../../../types/solvedState';
import type { WriteRange } from '../../../types/writeRange';
import { publishCommitDelivery } from '../../../utils/commit/publishCommitDelivery';
import { publishStateKeys } from '../../../utils/compute/publishStateKeys';
import { throwUnclaimedSettlementFailures } from '../../../utils/errors/throwUnclaimedSettlementFailures';
import { alignArraySnapshotSlots } from '../../../utils/loadValues/alignArraySnapshotSlots';
import { clearSubtreeState } from '../../../utils/reset/clearSubtreeState';
import { getSettlementScratch } from '../../../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../../../utils/scratch/releaseSettlementScratch';
import { publishArrayValidationMoves } from '../../../utils/validation/publishArrayValidationMoves';
import type { SettlementRecord } from '../record/SettlementRecord';
import { createRecordDelivery } from './createRecordDelivery';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { operationOptions } from './operationOptions';
import { publishInactiveRecords } from '../record/publishInactiveRecords';
import { publishRecordReadings } from '../record/publishRecordReadings';
import { recordOperationReports } from './recordOperationReports';

/**
 * Send the selected endpoint to the synchronous node and delivery adapters.
 * @param node - Target whose public entry owns the active chain
 * @param record - Mounted semantic state in which the outcome already committed
 * @param previous - Endpoint the public records currently represent
 * @param outcome - Completed operation with reports owned by the active chain
 * @param kind - Origin of the public entry
 * @param input - Original operation, including its delivery flags
 * @param coverage - Original caller coverage for a composed layer
 */
export function publishRecordOutcome<Self extends FieldNodeRecord<Self>>(
  node: Self,
  record: SettlementRecord,
  previous: PublishedReadings,
  outcome: Extract<SettlementOutcome, { kind: 'settled' }>,
  kind: FieldNodeWriteKind,
  input: SettlementInput,
  coverage?: readonly WriteRange[],
): void {
  if (outcome.published === previous && !outcome.reports.length) return;
  const runtime = node.rootNode.runtime;
  const scratch = getSettlementScratch(runtime);
  const { state } = record;
  try {
    const delivery = createRecordDelivery(
      node,
      kind,
      operationOptions(input),
      scratch,
    );
    if (input.kind === 'context') delivery.entryApi = 'setContext';
    if (kind === FieldNodeWriteKind.Load) delivery.loadScope = node;
    delivery.writeOrigins = coverage;
    if (outcome.checkpoint !== 'callerOnly') {
      if (input.kind === 'reset') clearSubtreeState(node);
      if (input.kind === 'load' && input.scope === 'formReset')
        clearSubtreeState(node, true);
    }
    const records = publishRecordReadings(
      state,
      previous,
      outcome.published,
      delivery,
      input.kind === 'load',
    );
    if (input.kind === 'array' && input.operation.kind !== 'update')
      publishArrayValidationMoves(delivery);
    if (outcome.formulaRefresh)
      delivery.formulaRefreshPaths = outcome.formulaRefresh.flatMap(
        (instance) => {
          const record = records.get(instance);
          return record ? [record.path] : [];
        },
      );
    publishInactiveRecords(state, outcome.published, records);
    runtime.context = state.context;
    runtime.loadSnapshot = state.loadSnapshot;
    if (
      delivery.arrayCounts.size > 0 &&
      (input.kind === 'write' || input.kind === 'update')
    ) {
      alignArraySnapshotSlots([...delivery.arrayCounts.keys()]);
      if (isModelValue(runtime.loadSnapshot, true))
        state.loadSnapshot = runtime.loadSnapshot;
    }
    for (const instance of outcome.clearedInteractions) {
      const cleared = records.get(instance);
      if (!cleared) continue;
      cleared.__state__ = captureFieldNodeChange(
        cleared,
        '__state__',
        shallowPatch(cleared.__state__, {
          [FieldNodeState.Edited]: false,
          [FieldNodeState.Touched]: false,
        }),
      );
      delivery.changedNodes.add(cleared);
    }
    for (const path of delivery.changedSource)
      delivery.dependencyOwnerPaths.add(path);
    publishStateKeys(delivery);
    recordOperationReports(delivery, outcome.reports);
    publishCommitDelivery(delivery);
    throwUnclaimedSettlementFailures(delivery);
  } finally {
    releaseSettlementScratch(scratch);
  }
}
