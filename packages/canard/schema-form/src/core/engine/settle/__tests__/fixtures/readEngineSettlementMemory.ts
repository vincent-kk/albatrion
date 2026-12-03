import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';

/**
 * Read mark and key in the engine's committed lifetime, even during a diagnostic sweep.
 * @param state - Store holding the successful commit's field memory.
 * @param field - Committed field under comparison.
 * @param virtual - Engine field with no writable source slot.
 * @returns The committed mark and comparison key.
 */
export function readEngineSettlementMemory(
  state: SettlementState,
  field: FieldReading,
  virtual: boolean,
) {
  const path = field.context.dataPath;
  if (!virtual) {
    if (field.slot === undefined)
      throw new Error('Missing engine storage slot at ' + path);
    const binding = state.baseline.instancesBySlot?.get(field.slot);
    if (binding !== undefined && binding !== field.instance)
      throw new Error('Engine slot bound to a different lifetime at ' + path);
  }
  const memory = state.memory.get(field.instance);
  return { mark: memory?.hasTakenDefault === true, key: memory?.derivedKey };
}
