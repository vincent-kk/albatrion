import type { InactiveEntry } from '../../../../../structures/contract/types/calculator';
import { sameList } from '../../../../../../../foundations/utils/compute/sameList';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { InactiveOwner } from '../../../../../structures/state/types/inactiveState';
import { placeBlocks } from './updateOwnerEntries/placeBlocks';
import { updateChildBlocks } from './updateOwnerEntries/updateChildBlocks';

/**
 * Replace the changed child blocks and retain a list whose ordered entry references still agree.
 * @param engineState - The engine with the already updated descendants' projections.
 * @param state - The committed layout and retained portions.
 * @param owner - The object or array the children belong to, live or beside the field that shows at its address.
 * @param previous - Its preceding projection, if it had one.
 * @param children - Direct child occurrences whose contribution can differ.
 * @returns The updated nonempty projection, or undefined for an empty owner.
 */
export function updateOwnerEntries(
  engineState: EngineState, state: State, owner: number, previous: InactiveOwner | undefined, children: ReadonlySet<number>,
): InactiveOwner | undefined {
  const blocks = previous?.blocks ?? new Map<number, readonly InactiveEntry[]>();
  const added = updateChildBlocks(engineState, state, owner, children, blocks);
  if (!added) return previous;
  if (!blocks.size) return undefined;
  const order = placeBlocks(state, owner, previous?.order ?? [], blocks, added);
  const entries: InactiveEntry[] = [];
  for (const child of order)
    for (const entry of blocks.get(child)!) entries.push(entry);
  if (previous && sameList(entries, previous.entries))
    return previous;
  return { blocks, order, entries: Object.freeze(entries) };
}
