import type { State } from '../../../../structures/state/types/state';
import { installInitial } from '../instances/installInitial';

/**
 * Store a source and its declared portions at an address that no field reads, for every layout the address can take.
 * @param state - The state; writes stored sources and the items of hidden arrays, journaled.
 * @param id - An occurrence at the address.
 * @param value - The source; undefined clears the address and everything below it.
 */
export function storeHidden(state: State, id: number, value: unknown): void {
  const map = state.instanceMap[id];
  const twins = state.template[id].selections?.get(state.local[id])?.twins;
  if (!twins) return installInitial(state, id, value, 'keep');
  for (const twin of twins) installInitial(state, map[twin], value, 'keep');
}
