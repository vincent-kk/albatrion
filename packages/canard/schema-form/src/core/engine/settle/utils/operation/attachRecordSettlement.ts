import type { FieldNodeRecord } from '../../../record';
import { SettlementRecord } from './SettlementRecord';
import { createRecordSettlement } from './createRecordSettlement';
import { isModelData } from './isModelData';

/**
 * Attach the operation store to its mounted runtime.
 * @param root - Form root that owns the operation storage
 * @returns The mounted operation state
 */
export function attachRecordSettlement<Self extends FieldNodeRecord<Self>>(
  root: Self,
): SettlementRecord {
  const runtime = root.runtime;
  const existing = runtime.settlementState;
  if (existing instanceof SettlementRecord) return existing;
  const record = createRecordSettlement(root);
  const context = isModelData(runtime.context) ? runtime.context : {};
  record.state.context = context;
  runtime.settlementState = record;
  runtime.refuseSettlementCallbackWrite = (path) => {
    const refuse = record.state.refuseCallbackWrite;
    if (!refuse) return false;
    refuse(path);
    return true;
  };
  return record;
}
