import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../../structures/state/types/state';
import type { Proposal } from '../../../types/proposal';
import { editWithin } from './editWithin';
import { stepInto } from './stepInto';

/**
 * Add one write to the proposal of the wave, after every earlier one. What is protected plays no part here.
 * @param state - The form as the wave found it; read only.
 * @param proposal - The proposal; gains the write.
 * @param names - The address from the root.
 * @param value - The value, undefined to clear.
 * @param write - The handler's entry; a formula has none.
 * @returns False when the address names a position its list does not have in the proposal. Such a write is void, but the
 *   containers on its way are made.
 */
export function foldWrite(
  state: State,
  proposal: Proposal,
  names: readonly string[],
  value: unknown,
  write?: InjectionWrite,
): boolean {
  let node = proposal.root;
  let depth = 0;
  while (depth < names.length && !node.isWhole) {
    const next = stepInto(state, node, names[depth]);
    if (next === 'missing') return false;
    // Nothing that can take the name stands here, so the node now holds a whole value.
    if (next === undefined) break;
    node = next;
    depth++;
  }
  const below = names.slice(depth);
  node.isCalculated = !write && below.length === 0;
  if (below.length > 0) {
    if (!editWithin(proposal.copies, node, below, value)) return false;
  } else {
    node.edits.clear();
    node.writes = [];
    node.isWhole = true;
    node.isOpened = false;
    node.value = value;
  }
  if (write) node.writes.push({ names: below, write });
  return true;
}
