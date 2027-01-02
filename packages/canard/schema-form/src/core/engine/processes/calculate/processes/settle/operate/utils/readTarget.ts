import { readAddress } from './readTarget/readAddress';
import type { Target } from '../../../../structures/contract/types/calculator';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import { isRetainedPosition } from '../../../../structures/state/utils/address/isRetainedPosition';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readRef } from '../../utils/lifetimes/readRef';

/** The root occurrence, also used as its ref before the first admission. */
const ROOT = 0;

/**
 * Resolve a held ref only for its current lifetime, wherever its item moved.
 * Resolve an address by following the root layout through field names and item positions.
 * @param engineState - The engine state.
 * @param target - A lifetime or an address.
 * @param editArray - An array verb may reach an array that does not show through its address, while every row around it is
 *   still in its list.
 * @returns The occurrence, or -1 when the lifetime ended or is not live, or the address holds no live field.
 */
export function readTarget(engineState: EngineState, target: Target, editArray: boolean): number {
  const state = engineState.state;
  if (!state) return -1;
  const at = typeof target === 'number'
    ? engineState.idOf.get(target) ?? (target === ROOT && state.operation === 0 ? ROOT : -1)
    : readAddress(state, target.segments);
  if (at < 0) return -1;
  if (state.live[at]) {
    const ref = readRef(engineState, state, at);
    if (typeof target === 'number' && (target !== ROOT || state.operation !== 0)) return ref === target ? at : -1;
    return ref >= 0 || state.operation === 0 ? at : -1;
  }
  return editArray && typeof target !== 'number' && state.kind[at] === ARRAY && isRetainedPosition(state, at) ? at : -1;
}
