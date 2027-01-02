import type { State } from '../../../../../../structures/state/types/state';
import { closeInput } from '../../closeInput';

/**
 * End the input before for a test that gives a state its inputs without `operate`, which closes each of them.
 * @param state - The state; its record and its journal are empty after the call.
 */
export const startNextInput = (state: State): void =>
  closeInput({ state, isSettling: false, childLayouts: new Map() });
