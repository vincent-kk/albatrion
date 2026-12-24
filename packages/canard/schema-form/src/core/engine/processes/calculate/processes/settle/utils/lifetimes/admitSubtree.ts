import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { admitLifetime } from './admitLifetime';
import { readChildren } from './readChildren';
import { readRef } from './readRef';

/**
 * Admit every live field of a subtree that holds no lifetime yet, in the preorder of the installed layout, parent
 * first, so a child admitted together with its parent has the greater ref. A field that holds a lifetime keeps it.
 * @param engineState - The engine state; gains the new lifetimes.
 * @param state - The core state.
 * @param top - The subtree's root occurrence.
 * @param admitted - Gains the newly admitted occurrences, in that preorder.
 * @returns `admitted`.
 */
export function admitSubtree(engineState: EngineState, state: State, top: number, admitted: number[]): number[] {
  if (!state.live[top]) return admitted;
  if (readRef(engineState, state, top) < 0) {
    admitLifetime(engineState, state, top);
    admitted.push(top);
  }
  for (const child of readChildren(state, top)) admitSubtree(engineState, state, child, admitted);
  return admitted;
}
