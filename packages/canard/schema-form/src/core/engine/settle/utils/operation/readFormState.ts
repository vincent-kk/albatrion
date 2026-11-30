import type { ReadFormState } from '../../types/formState';
import { SettlementRecord } from './SettlementRecord';
import { snapshotSettlement } from './snapshotSettlement';

/**
 * Read the mounted root's complete semantic state, separate from delivery and validation.
 * @param root - Record whose settlement is mounted
 * @returns Detached canonical replay data for its last public boundary
 */
export const readFormState: ReadFormState = (root) => {
  const settlement = root.rootNode.runtime.settlementState;
  if (!(settlement instanceof SettlementRecord))
    throw Error('The root has no mounted settlement state');
  return snapshotSettlement(settlement.state);
};
