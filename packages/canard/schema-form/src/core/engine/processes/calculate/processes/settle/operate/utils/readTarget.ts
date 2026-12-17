import { readAddress } from './readTarget/readAddress';
import type { Target } from '../../../../structures/contract/types/formEngine';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import { isRetainedPosition } from '../../../../structures/state/utils/address/isRetainedPosition';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readRef } from '../../utils/lifetimes/readRef';

/** The root occurrence, also used as its ref before the first admission. */
const ROOT = 0;

/**
 * Resolve a held ref only for its current lifetime, wherever its item moved.
 * Resolve an address by following the root layout through field names and item positions.
 * @param state - The engine state.
 * @param target - A lifetime or an address.
 * @param editArray - An array verb may reach a retained array through its address.
 * @returns The occurrence, or -1 when the lifetime ended or is not live, or the address holds no live field.
 */
export function readTarget(state: EngineState, target: Target, editArray: boolean): number {
  const form = state.form;
  if (!form) return -1;
  const at = typeof target === 'number'
    ? state.idOf[target] ?? (target === ROOT && form.operation === 0 ? ROOT : -1)
    : readAddress(form, target.segments);
  if (at < 0) return -1;
  if (form.live[at]) {
    const ref = readRef(state, form, at);
    if (typeof target === 'number' && (target !== ROOT || form.operation !== 0)) return ref === target ? at : -1;
    return ref >= 0 || form.operation === 0 ? at : -1;
  }
  return editArray && typeof target !== 'number' && form.kind[at] === ARRAY && form.graph.contractGates &&
    isRetainedPosition(form, at) ? at : -1;
}
