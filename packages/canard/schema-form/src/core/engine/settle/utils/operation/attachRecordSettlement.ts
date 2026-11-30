import type { FieldNodeRecord } from '../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../types/value';
import type { SettlementInput, SettlementOutcome } from '../../types/operation';
import { getSettlementScratch } from '../scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../scratch/releaseSettlementScratch';
import { readSourceTree } from '../slots/readSourceTree';
import { SettlementRecord } from './SettlementRecord';
import { captureRecordBaseline } from './captureRecordBaseline';
import { createRecordDelivery } from './createRecordDelivery';
import { createRecordSettlement } from './createRecordSettlement';
import { indexLiveRecords } from './indexLiveRecords';
import { isModelData } from './isModelData';
import { isModelValue } from './isModelValue';

/**
 * Bind records from an entry that still publishes through its own prepared shape.
 * @param root - Form root currently at a committed observation
 * @param settle - Operation applying the adopted raw channels with reactions suppressed
 * @param isLoad - A fresh root can use a load's empty entry baseline directly
 * @returns The mounted operation state
 */
export function attachRecordSettlement<Self extends FieldNodeRecord<Self>>(
  root: Self,
  settle: (
    state: SettlementRecord['state'],
    input: SettlementInput,
  ) => SettlementOutcome,
  isLoad: boolean,
): SettlementRecord {
  const runtime = root.runtime;
  const existing = runtime.settlementState;
  if (
    existing instanceof SettlementRecord &&
    existing.publishedCommit === runtime.commitNumber
  )
    return existing;
  const record = createRecordSettlement(root);
  const context = isModelData(runtime.context) ? runtime.context : {};
  record.state.context = context;
  if (!isLoad || runtime.commitNumber !== undefined) {
    const scratch = getSettlementScratch(runtime);
    try {
      const delivery = createRecordDelivery(
        root,
        FieldNodeWriteKind.Load,
        WriteOption.Overwrite,
        scratch,
      );
      settle(record.state, {
        kind: 'load',
        scope: 'mount',
        value: readSourceTree(root, delivery),
        context,
        option: WriteOption.Overwrite | WriteOption.DisableAutomaticWrites,
      });
      if (isModelValue(runtime.loadSnapshot))
        record.state.loadSnapshot = runtime.loadSnapshot;
      captureRecordBaseline(record.state, root, indexLiveRecords(root));
    } finally {
      releaseSettlementScratch(scratch);
    }
  }
  record.publishedCommit = runtime.commitNumber;
  runtime.settlementState = record;
  runtime.refuseSettlementCallbackWrite = (path) => {
    const refuse = record.state.refuseCallbackWrite;
    if (!refuse) return false;
    refuse(path);
    return true;
  };
  return record;
}
