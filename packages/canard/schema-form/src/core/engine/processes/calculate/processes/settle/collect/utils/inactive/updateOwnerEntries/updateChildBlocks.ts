import { readBlock } from './readBlock';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';
import type { InactiveEntry } from '../../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Update only affected blocks whose ordered entry references changed.
 * @param engineState - The engine with the already updated descendants' projections.
 * @param state - The committed layout and stored data.
 * @param owner - The live container receiving the child blocks.
 * @param children - The direct children whose contribution may differ.
 * @param blocks - The owner's nonempty blocks, replaced or removed when changed.
 * @returns The children that had no block before, or undefined when no block changed.
 */
export function updateChildBlocks(
  engineState: EngineState, state: State, owner: number, children: ReadonlySet<number>,
  blocks: Map<number, readonly InactiveEntry[]>,
): readonly number[] | undefined {
  let added: number[] | undefined;
  for (const child of children) {
    const before = blocks.get(child) ?? EMPTY_ARRAY;
    const block = readBlock(engineState, state, owner, child);
    if (before === block || sameList(before, block)) continue;
    added ??= [];
    if (block.length && !before.length) added.push(child);
    if (block.length) blocks.set(child, block);
    else blocks.delete(child);
  }
  return added;
}
