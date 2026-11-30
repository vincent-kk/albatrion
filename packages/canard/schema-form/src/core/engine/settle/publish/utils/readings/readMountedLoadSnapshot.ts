import type { FieldNodeRecord } from '../../../../record';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';

/**
 * Read the aligned snapshot committed for the mount.
 * @param node - Record on the mounted tree, or a prepared root before its first load.
 * @returns Aligned raw data, with the binding input available before mount.
 */
export function readMountedLoadSnapshot<Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown {
  const record = node.runtime.settlementState;
  return record instanceof SettlementRecord ? record.state.loadSnapshot : node.runtime.loadSnapshot;
}
