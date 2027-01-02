import type { State } from '../../../../structures/state/types/state';

/**
 * Hold the undeclared keys listed at an address, which every reader of the form shares, before another source is listed there.
 * @param state - The state; read only until the result is called.
 * @param at - The address slot.
 * @returns Puts the listing back as it is now.
 */
export function holdListing(
  state: Pick<State, 'extrasSrc' | 'extrasList'>,
  at: number,
): () => void {
  const source = state.extrasSrc[at];
  const list = state.extrasList[at];
  return () => {
    state.extrasSrc[at] = source;
    state.extrasList[at] = list;
  };
}
