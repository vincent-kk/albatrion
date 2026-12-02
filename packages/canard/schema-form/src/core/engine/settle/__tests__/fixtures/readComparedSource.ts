import { readRecordSource } from '../../publish/utils/record/readRecordSource';
import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';

/**
 * Observe the source that record publication reads for this solved strategy.
 * @param state - Engine store at the compared operation boundary.
 * @param field - Live reading at that same boundary.
 * @returns Installed source as read for the field's solved strategy.
 */
export function readComparedSource(
  state: SettlementState,
  field: FieldReading,
) {
  const source =
    field.slot === undefined ? undefined : state.sources.get(field.slot);
  return readRecordSource(state, source, field.strategy === 'terminal');
}
