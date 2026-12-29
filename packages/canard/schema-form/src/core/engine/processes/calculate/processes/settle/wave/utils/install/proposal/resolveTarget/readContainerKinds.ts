import {
  K_ARRAY,
  K_OBJECT,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import type { State } from '../../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../../structures/state/utils/selections/readSelection';
import type { Declared } from './findDeclared';
import { readAppliedKinds } from './readAppliedKinds';

/**
 * Read the kinds that the declarations of an address accept together: those in effect at a field that shows, and at any
 * other place those that apply whatever the place itself holds.
 * @param state - The form as the wave found it; read only.
 * @param declared - What declares the address.
 * @returns A bit set of the `K_*` constants, both containers where nothing declares the address.
 */
export function readContainerKinds(state: State, declared: Declared): number {
  if (declared === undefined) return K_OBJECT | K_ARRAY;
  if (typeof declared !== 'number') return declared.accept;
  const plan = state.selectionAt[declared];
  if (!plan) return state.acceptAt[declared];
  if (state.live[declared]) return readSelection(state, declared)!.accept;
  const instance = state.instanceMap[declared];
  return readAppliedKinds(state, plan, instance) ?? K_OBJECT | K_ARRAY;
}
