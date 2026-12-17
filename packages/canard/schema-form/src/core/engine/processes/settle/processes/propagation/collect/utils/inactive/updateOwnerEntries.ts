import type { InactiveEntry } from '../../../../../structures/contract/types/formEngine';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
import type { InactiveOwner } from '../../../../../structures/state/types/inactiveState';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { updateChildBlocks } from './updateOwnerEntries/updateChildBlocks';

/**
 * Replace the changed child blocks and retain a list whose ordered entry references still agree.
 * @param state - The engine with the already updated descendants' projections.
 * @param form - The committed layout and retained portions.
 * @param owner - A live container.
 * @param previous - Its preceding projection, if it had one.
 * @param children - Direct child occurrences whose contribution can differ.
 * @returns The updated nonempty projection, or undefined for an empty owner.
 */
export function updateOwnerEntries(
  state: EngineState, form: Form, owner: number, previous: InactiveOwner | undefined, children: ReadonlySet<number>,
): InactiveOwner | undefined {
  const blocks = previous?.blocks ?? new Map<number, readonly InactiveEntry[]>();
  if (!updateChildBlocks(state, form, owner, children, blocks)) return previous;
  if (!blocks.size) return undefined;
  const entries: InactiveEntry[] = [];
  for (const child of orderByLayout(form, [], new Set(blocks.keys())))
    for (const entry of blocks.get(child)!) entries.push(entry);
  if (previous && entries.length === previous.entries.length && entries.every((entry, index) => entry === previous.entries[index]))
    return previous;
  return { blocks, entries: Object.freeze(entries) };
}
