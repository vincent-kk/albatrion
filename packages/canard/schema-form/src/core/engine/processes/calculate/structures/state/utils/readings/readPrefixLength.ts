import type { State } from '../../types/state';

/**
 * Read how many fixed-prefix places an array declares (MODEL 86, 397: each always has an instance).
 * @param state - The state; read only.
 * @param array - An array occurrence.
 * @returns The prefix length; 0 for a list without a prefix.
 */
export function readPrefixLength(state: Pick<State, 'template' | 'local'>, array: number): number {
  return state.template[array].prefix[state.local[array]]?.length ?? 0;
}
