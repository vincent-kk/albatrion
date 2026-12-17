import type { State } from '../../../../structures/state/types/state';
import { readChildren } from './readChildren';

/**
 * List the live fields of a subtree breadth-first, children in layout order (an array's items in position order), the order of the
 * settled outcome's `interactionResets` (contract `SettledOutcome`).
 * @param state - The core state.
 * @param top - The subtree's root occurrence.
 * @returns The occurrences, `top` first.
 */
export function listSubtree(state: State, top: number): number[] {
  const out = [top];
  for (let outIndex = 0; outIndex < out.length; outIndex++) for (const child of readChildren(state, out[outIndex])) if (state.live[child]) out.push(child);
  return out;
}
