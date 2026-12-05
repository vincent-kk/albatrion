import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';
import { readHeldSource } from '../../utils/sources/readHeldSource';

/**
 * Read the same held source publication provides for this field.
 * @param state - Engine store after its operation
 * @param field - Published reading identifying the slot and its strategy
 * @returns Held source for this field at the selected endpoint
 */
export function readComparedSource(
  state: SettlementState,
  field: FieldReading,
) {
  const source =
    field.slot === undefined ? undefined : state.sources.get(field.slot);
  return readHeldSource(source, state, field.strategy === 'terminal');
}
