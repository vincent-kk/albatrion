import type { State } from '../../../../structures/state/types/state';
import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { readRecursiveLayoutKey } from '../../../../structures/state/utils/address/readRecursiveLayoutKey';

/**
 * List the candidates of one operation in the current layout order (the order `readingChanges`, `arrivals` and
 * `misfitNotices` promise), each once, without sorting what a verb moved: `run` is already in layout order (the
 * lifetimes an operation admitted in preorder, then the items it moved in position order), so only the other changed
 * fields are ordered and the two lists are merged. Fields of the form's own graph are numbered in layout preorder, so
 * while every changed field is one of them the ascending order is the layout order; an item field orders by its
 * array's place, its item's position and its local preorder inside the item, which agrees on the form's own fields.
 * Cost: one layout key per other field, read before the sort, and one per field of `run` while other fields remain to
 * place; a comparison allocates nothing.
 * @param state - The core state.
 * @param run - Occurrences in layout order.
 * @param changed - Other changed occurrences; those in `run` are dropped from it.
 * @returns The candidates.
 */
export function orderByLayout(state: State, run: readonly number[], changed: Set<number>): number[] {
  for (const id of run) changed.delete(id);
  const rest = [...changed];
  if (rest.every((id) => state.template[id] === state.graph)) {
    rest.sort((left, right) => left - right);
    if (!run.length) return rest;
  }
  const keyed = rest.map((id): readonly [number[], number] => [readLayoutKey(state, id), id]);
  keyed.sort((left, right) => compareNumberLists(left[0], right[0]));
  if (!run.length) return keyed.map((entry) => entry[1]);
  const out: number[] = [];
  let index = 0;
  for (const id of run) {
    const key = index < keyed.length ? readLayoutKey(state, id) : undefined;
    while (key && index < keyed.length && compareNumberLists(keyed[index][0], key) < 0) out.push(keyed[index++][1]);
    out.push(id);
  }
  while (index < keyed.length) out.push(keyed[index++][1]);
  return out;
}

/** The layout key of an occurrence: from the root, an own-graph id, then per enclosing item its position and local index. */
function readLayoutKey(state: State, id: number): number[] {
  if (state.graph.hasRecursiveLayout) return readRecursiveLayoutKey(state, id);
  const key: number[] = [];
  let at = id;
  for (; state.template[at] !== state.graph; at = state.parent[state.instanceMap[at][0]]) key.push(state.local[at], state.pos[state.instanceMap[at][0]]);
  key.push(at);
  return key.reverse();
}
