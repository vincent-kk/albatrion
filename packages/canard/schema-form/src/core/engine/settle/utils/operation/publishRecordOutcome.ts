import { captureFieldNodeChange, shallowPatch } from '../../../record';
import type { FieldNodeRecord } from '../../../record';
import { FieldNodeState } from '../../../types/state';
import { FieldNodeWriteKind } from '../../../types/value';
import type { WriteOption } from '../../../types/value';
import type { SettlementOutcome } from '../../types/operation';
import type { PublishedReadings } from '../../types/solvedState';
import { publishCommitDelivery } from '../commit/publishCommitDelivery';
import { publishStateKeys } from '../compute/publishStateKeys';
import { getSettlementScratch } from '../scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../scratch/releaseSettlementScratch';
import type { SettlementRecord } from './SettlementRecord';
import { createRecordDelivery } from './createRecordDelivery';
import { publishInactiveRecords } from './publishInactiveRecords';
import { publishRecordReadings } from './publishRecordReadings';
import { recordOperationReports } from './recordOperationReports';

/**
 * Send the selected endpoint to the synchronous node and delivery adapters.
 * @param node - Target whose public entry owns the active chain
 * @param record - Mounted semantic state in which the outcome already committed
 * @param previous - Endpoint the public records currently represent
 * @param outcome - Completed operation with reports owned by the active chain
 * @param kind - Origin of the public entry
 * @param option - Original flags supplied at that boundary
 */
export function publishRecordOutcome<Self extends FieldNodeRecord<Self>>(
  node: Self,
  record: SettlementRecord,
  previous: PublishedReadings,
  outcome: Extract<SettlementOutcome, { kind: 'settled' }>,
  kind: FieldNodeWriteKind,
  option: WriteOption,
): void {
  if (outcome.published === previous && !outcome.reports.length) return;
  const runtime = node.rootNode.runtime;
  const scratch = getSettlementScratch(runtime);
  const { state } = record;
  try {
    const delivery = createRecordDelivery(node, kind, option, scratch);
    if (kind === FieldNodeWriteKind.Load) delivery.loadScope = node;
    const records = publishRecordReadings(
      state,
      previous,
      outcome.published,
      delivery,
    );
    publishInactiveRecords(state, outcome.published, records);
    runtime.context = state.context;
    runtime.loadSnapshot = state.loadSnapshot;
    for (const instance of outcome.clearedInteractions) {
      const cleared = records.get(instance);
      if (!cleared) continue;
      cleared.__state__ = captureFieldNodeChange(
        cleared,
        '__state__',
        shallowPatch(cleared.__state__, {
          [FieldNodeState.Edited]: undefined,
          [FieldNodeState.Touched]: undefined,
        }),
      );
      delivery.changedNodes.add(cleared);
    }
    for (const path of delivery.changedSource)
      delivery.dependencyOwnerPaths.add(path);
    publishStateKeys(delivery);
    recordOperationReports(delivery, outcome.published, outcome.reports);
    publishCommitDelivery(delivery);
    record.publishedCommit = runtime.commitNumber;
  } finally {
    releaseSettlementScratch(scratch);
  }
}
