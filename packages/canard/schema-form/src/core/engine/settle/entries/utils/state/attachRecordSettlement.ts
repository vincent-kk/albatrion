import { find } from '../../../../navigation';
import type { FieldNodeRecord } from '../../../../record';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { createRecordSettlement } from './createRecordSettlement';

/**
 * Attach the operation store to its mounted runtime.
 * @param root - Form root that owns the operation storage
 * @param load - Already copied data of the incoming load, if this call loads the form
 * @returns The mounted operation state
 */
export function attachRecordSettlement<Self extends FieldNodeRecord<Self>>(
  root: Self,
  load?: { readonly value: unknown },
): SettlementRecord {
  const runtime = root.runtime;
  const existing = runtime.settlementState;
  if (existing instanceof SettlementRecord) return existing;
  const snapshot = load
    ? load.value
    : copyCallerInput(runtime.loadSnapshot, runtime.blueprint.root);
  const record = createRecordSettlement(root, snapshot);
  runtime.settlementState = record;
  runtime.resolveSettlementWriteNode = (node) => {
    const instance = record.instances.get(node);
    if (instance === undefined) return undefined;
    const field = record.state.baseline.fields.get(instance);
    if (!field) return undefined;
    const current = find(root, field.context.dataPath);
    return current && record.instances.get(current) === instance
      ? current
      : undefined;
  };
  runtime.refuseSettlementCallbackWrite = (path) => {
    const refuse = record.state.refuseCallbackWrite;
    if (!refuse) return false;
    refuse(path);
    return true;
  };
  return record;
}
