import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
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
 * @param form - The working form.
 * @param output - The solution observed by every handler.
 * @param writes - Validated entries in merge order.
 * @returns Whether a write was effective and a Solve is required.
 */
export function applyFixedWrites(form: Form, output: unknown, writes: readonly InjectionWrite[]): boolean {
  const state = form.injections!;
  const owned = new WeakSet<object>();
  let funding: ReactionAncestry | undefined;
  let working = output;
  for (const { path: frozen, value: returned, ancestry, origin, owner } of writes) {
    const path = form.graph.hasSourceDependentLayout
      ? followInjectionPath(form, frozen.map(String), frozen)?.path : frozen;
    if (!path) continue;
    const current = walkInjectionTarget(form, path, false);
    if (current !== undefined && form.loading && form.protectedSlots.has(form.slot[current])) continue;
    const value = protectInjectionValue(form, current, returned);
    const isWorkingMisfit = current !== undefined && !state.births.has(current) && isMisfit(form, current);
    if (isDeepSame(value, readAtPath(working, path)) && !isWorkingMisfit) continue;
    state.writeAncestry = ancestry;
    let target: number | undefined;
    try {
      target = walkInjectionTarget(form, path, true);
      if (target === undefined) continue;
      const invalidates = form.kind[target] !== LEAF && !isDeepSame(value, readAtPath(output, path));
      installAt(form, target, value, invalidates, origin);
      stampWriteBirths(form, target, value, ancestry);
    } finally {
      state.writeAncestry = undefined;
    }
    state.applied.push({ path, owner });
    working = overlayInjectionValue(working, path, value, owned);
    funding = joinReactionAncestry(funding, ancestry);
    if (form.instrument) form.instrument.injected++;
    if (form.recursiveInputRefusal) break;
  }
  fundSolveBirths(form, funding);
  state.solveAncestry = funding;
  return funding !== undefined;
}
