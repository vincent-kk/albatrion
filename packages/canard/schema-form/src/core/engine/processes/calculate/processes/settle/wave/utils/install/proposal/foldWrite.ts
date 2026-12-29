import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import type { ReactionPath } from '../../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../../structures/state/types/state';
import type { Proposal } from '../../../types/proposal';
import { editWithin } from './editWithin';
import { markFreshBelow } from './markFreshBelow';
import { stepInto } from './stepInto';

/**
 * Add one write to the proposal of the wave, after every earlier one. What is protected plays no part here.
 * @param state - The form as the wave found it; only a closed recursive property on the way opens, journaled.
 * @param proposal - The proposal; gains the write.
 * @param path - The address, resolved just before the write (`resolveTarget`).
 * @param value - The value, undefined to clear.
 * @param write - The handler's entry; a formula has none.
 * @returns False when the address names a position its list does not have in the proposal. Such a write is void and
 *   leaves every earlier one as it is, but the containers on its way are made.
 */
export function foldWrite(
  state: State,
  proposal: Proposal,
  path: ReactionPath,
  value: unknown,
  write?: InjectionWrite,
): boolean {
  let node = proposal.root;
  let depth = 0;
  while (depth < path.length && node.edit.form !== 'whole') {
    const next = stepInto(state, node, path[depth]);
    if (next === 'missing') return false;
    // No field divides what stands here, so the node now holds it as a whole.
    if (next === undefined) break;
    node = next;
    depth++;
  }
  const below = path.slice(depth);
  if (below.length === 0) {
    markFreshBelow(proposal.fresh, node, value);
    node.edit = { form: 'whole', value, isOwnResult: write === undefined };
  } else if (!editWithin(proposal, node, below, value)) return false;
  if (write) node.writes.push({ names: below.map(String), write });
  return true;
}
