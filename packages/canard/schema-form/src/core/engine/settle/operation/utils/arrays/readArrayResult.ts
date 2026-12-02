import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import { readArrayItemValue } from './readArrayItemValue';

/**
 * Read an array verb's result once its operation has committed.
 * @param state - Form after the operation's commit
 * @param prepared - The operation's caller normalization
 * @returns For an update, the value its position holds after the commit (`readArrayItemValue`); for another verb,
 * the result its plan read before the edit
 */
export function readArrayResult(
  state: Pick<SettlementState, 'sources' | 'baseline' | 'blueprint'>,
  prepared: Pick<PreparedOperation, 'arrayResult' | 'updatedPosition'>,
): unknown {
  const position = prepared.updatedPosition;
  if (!position) return prepared.arrayResult;
  const { layouts, host, index } = position;
  return readArrayItemValue(
    state,
    layouts,
    state.sources.get(host.slot) ?? host,
    index,
  );
}
