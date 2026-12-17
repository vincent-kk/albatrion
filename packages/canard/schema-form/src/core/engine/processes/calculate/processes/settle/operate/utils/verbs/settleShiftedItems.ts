import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { admitSubtree } from '../../../utils/lifetimes/admitSubtree';
import { listDepartures } from '../../../utils/lifetimes/listDepartures';
import { listPreviousSubtree } from '../../../utils/lifetimes/listPreviousSubtree';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { readRef } from '../../../utils/lifetimes/readRef';

/**
 * Settle the items a list edit moved, after the core's edit (MODEL 86; contract `ArrayVerb`): a moved item whose new
 * position has another template ended, since the core started a fresh instance there with the moved source, so it
 * and its subtree depart and leave the relocations (a lifetime is in at most one list); every item from `from` on that
 * holds no lifetime begins one with its live subtree, in layout order (a moved item keeps its subtree, so only a new
 * instance has fields to admit). Where every position has the same template nothing ends.
 * Cost: the moved items and their subtrees, as the relocations already are.
 * @param engineState - The engine state; gains the new lifetimes.
 * @param state - The core state after the edit.
 * @param array - The edited array occurrence.
 * @param from - The first position whose item may be new.
 * @param moving - The refs of the items the edit moved, read before it.
 * @param relocations - The relocations listed before the edit.
 * @param departures - Gains the ended items with their subtrees.
 * @param candidates - Gains the occurrences of the new lifetimes.
 * @returns The relocations of the lifetimes that continue.
 */
export function settleShiftedItems(engineState: EngineState, state: State, array: number, from: number, moving: readonly number[],
  relocations: SettledOutcome['relocations'], departures: SettledOutcome['departures'][number][], candidates: number[]): SettledOutcome['relocations'] {
  const ended = new Set<number>();
  for (const ref of moving) {
    const id = engineState.idOf[ref];
    if (state.live[id] && readRef(engineState, state, id) === ref) continue;
    for (const each of listPreviousSubtree(engineState, ref, [])) ended.add(each);
    listDepartures(engineState, state, ref, departures);
  }
  const list = state.items[array]!;
  for (let listIndex = from; listIndex < list.length; listIndex++) {
    const live = resolveLiveItem(state, list[listIndex]);
    if (readRef(engineState, state, live) < 0) admitSubtree(engineState, state, live, candidates);
  }
  return ended.size ? relocations.filter(({ ref }) => !ended.has(ref)) : relocations;
}
