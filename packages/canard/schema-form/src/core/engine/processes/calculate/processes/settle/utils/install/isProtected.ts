import type { State } from '../../../../structures/state/types/state';

/**
 * Tell whether the value at an address is protected from the rules of this input. What a protected container keeps out of sight goes on
 * with it, in every layout of the address.
 * @param state - The state; read only.
 * @param id - An occurrence at the address.
 * @returns Whether a rule cannot take what the address holds.
 */
export const isProtected = (state: State, id: number): boolean =>
  state.heldAt[state.slot[id]] === state.operation;
