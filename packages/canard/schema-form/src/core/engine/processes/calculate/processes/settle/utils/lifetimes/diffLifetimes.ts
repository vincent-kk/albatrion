import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { toOccurrenceRef } from './toOccurrenceRef';
import { admitSubtree } from './admitSubtree';
import { hasArraysBelow } from './hasArraysBelow';
import { listPreviousSubtree } from './listPreviousSubtree';
import { readLifetimeOriginal } from './readLifetimeOriginal';
import { readRef } from './readRef';

/**
 * Compare the lifetimes below the root of a write, load or reset with the layout it installed (MODEL 86: a whole write
 * aligns items by index, so an item whose position stays keeps its lifetime): a lifetime whose occurrence is no longer
 * live, or was reused, ended; a live field with no lifetime begins one. Runs only where the compiled graph holds an
 * array below the root, since elsewhere no lifetime begins or ends; cost follows that subtree.
 * @param engineState - The engine state; gains the new lifetimes.
 * @param state - The core state after the operation.
 * @param top - The root occurrence of what the operation wrote or loaded.
 * @param candidates - Gains the occurrences of the new lifetimes, in preorder.
 * @returns The ended lifetimes in previous-layout preorder, with the load original at their occurrence.
 */
export function diffLifetimes(engineState: EngineState, state: State, top: number, candidates: number[]): SettledOutcome['departures'] {
  if (!hasArraysBelow(engineState, state, top)) return EMPTY_LIST;
  const departures: SettledOutcome['departures'][number][] = [];
  for (const ref of listPreviousSubtree(engineState, readRef(engineState, state, top), [])) {
    const id = engineState.idOf[ref];
    if (!state.live[id] || readRef(engineState, state, id) !== ref) departures.push({ ref: toOccurrenceRef(ref), original: readLifetimeOriginal(engineState, state, ref, true) });
  }
  admitSubtree(engineState, state, top, candidates);
  return departures;
}
