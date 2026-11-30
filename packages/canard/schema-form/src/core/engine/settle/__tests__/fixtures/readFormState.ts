import type { ReadFormState } from '../../types/formState';
import { SettlementRecord } from '../../utils/modelState/SettlementRecord';
import { snapshotSettlement } from '../../operation/utils/checkpoint/snapshotSettlement';

/**
 * Read the mounted root's complete semantic state, separate from delivery and validation.
 * @param root - Record whose settlement is mounted
 * @returns Detached canonical replay data for its last public boundary
 */
export const readFormState: ReadFormState = (root) => {
  const settlement = root.rootNode.runtime.settlementState;
  if (!(settlement instanceof SettlementRecord))
    throw Error('The root has no mounted settlement state');
  const state = {
    ...settlement.state,
    memory: new Map(settlement.state.memory),
  };
  return snapshotSettlement(state);
};
