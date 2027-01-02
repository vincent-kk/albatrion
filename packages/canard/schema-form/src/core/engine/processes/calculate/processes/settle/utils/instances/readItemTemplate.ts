import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';

/**
 * Select the item template of a position of an array: the prefix template when the position falls inside the
 * prefix, else the tail template.
 *
 * @param state - the mounted form; read only.
 * @param array - an array occurrence id with an item template.
 * @param index - a position in the array, zero based.
 * @returns the template graph an item at `index` is an instance of.
 */
export function readItemTemplate(state: State, array: number, index: number): Graph {
  const pre = state.template[array].prefix[state.local[array]];
  return pre !== null && index < pre.length
    ? pre[index]
    : state.template[array].template[state.local[array]]!;
}
