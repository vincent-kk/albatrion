import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { ReactionAncestry } from '../../../../../structures/state/types/reactionLineage';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { joinReactionAncestry } from '../../../utils/budget/joinReactionAncestry';
import { fundSolveBirths } from '../../../utils/budget/fundSolveBirths';
import { installAt } from '../../../utils/install/installAt';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { followInjectionPath } from './followInjectionPath';
import { overlayInjectionValue } from './overlayInjectionValue';
import { protectInjectionValue } from './protectInjectionValue';
import { stampWriteBirths } from './stampWriteBirths';
import { walkInjectionTarget } from './walkInjectionTarget';

/**
 * Install ordered effective writes and fund Solve-created lifetimes (MODEL 274–293).
 * @param state - The working state.
 * @param output - The solution observed by every handler.
 * @param writes - Validated entries in merge order.
 * @returns Whether a write was effective and a Solve is required.
 */
export function applyFixedWrites(state: State, output: unknown, writes: readonly InjectionWrite[]): boolean {
  const injectionState = state.injections!;
  const owned = new WeakSet<object>();
  let funding: ReactionAncestry | undefined;
  let working = output;
  for (const { path: frozen, value: returned, ancestry, origin, owner } of writes) {
    const path = state.graph.hasSourceDependentLayout
      ? followInjectionPath(state, frozen.map(String), frozen)?.path : frozen;
    if (!path) continue;
    const current = walkInjectionTarget(state, path, false);
    if (current !== undefined && state.loading && state.protectedSlots.has(state.slot[current])) continue;
    const value = protectInjectionValue(state, current, returned);
    const isWorkingMisfit = current !== undefined && !injectionState.births.has(current) && isMisfit(state, current);
    if (isDeepSame(value, readAtPath(working, path)) && !isWorkingMisfit) continue;
    injectionState.writeAncestry = ancestry;
    let target: number | undefined;
    try {
      target = walkInjectionTarget(state, path, true);
      if (target === undefined) continue;
      const invalidates = state.kind[target] !== LEAF && !isDeepSame(value, readAtPath(output, path));
      installAt(state, target, value, invalidates, origin);
      stampWriteBirths(state, target, value, ancestry);
    } finally {
      injectionState.writeAncestry = undefined;
    }
    injectionState.applied.push({ path, owner });
    working = overlayInjectionValue(working, path, value, owned);
    funding = joinReactionAncestry(funding, ancestry);
    if (state.instrument) state.instrument.injected++;
    if (state.recursiveInputRefusal) break;
  }
  fundSolveBirths(state, funding);
  injectionState.solveAncestry = funding;
  return funding !== undefined;
}
