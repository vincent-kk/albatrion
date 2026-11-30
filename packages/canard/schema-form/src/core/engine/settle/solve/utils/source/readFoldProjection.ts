import type { BlueprintChildEntry } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { findItemBinding } from '../../../utils/sources/findItemBinding';
import { itemPositionKey } from '../../../utils/sources/itemPositionKey';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedSourceValue } from './readSelectedSourceValue';

/**
 * Read a fold's held source once per position, before interpreting a candidate. Naming the
 * owning fold's slot lets a selected candidate of another fold switch to its own slot.
 * @param state - Stable store and fold choices from complete layouts
 * @param parent - Source owning the repeated or fixed position
 * @param index - Physical index at the current address
 * @param entries - All potential kinds authored for the position
 * @param supplied - Unsplit input for a position that has yet to acquire a lifetime
 * @returns Shared input, absent for positions with a single candidate
 */
export const readFoldProjection = (
  state: ProjectionState,
  parent: FieldSource,
  index: number,
  entries: readonly BlueprintChildEntry[],
  supplied: ModelValue,
): FoldProjection | undefined => {
  if (entries.length < 2) return undefined;
  const { input } = state;
  const position = itemPositionKey(parent.slot, index);
  const path = [...parent.path, index];
  const readSlot = ({ node }: BlueprintChildEntry) =>
    input.resolveSourceSlot(path, node.id, parent.slot);
  const binding = findItemBinding(entries, (entry) =>
    input.sources.get(readSlot(entry)),
  );
  const current = binding?.source.isCurrentItemFold
    ? binding.source.slot
    : undefined;
  const switched = state.folds.get(position);
  if (switched !== undefined) {
    const entry = entries.find((candidate) => readSlot(candidate) === switched);
    const source = input.sources.get(switched);
    return {
      position,
      current,
      slot: switched,
      value:
        source &&
        entry &&
        readSelectedSourceValue(input, source, entry.node, [], true),
    };
  }
  if (!binding) return { position, value: supplied };
  const value = readSelectedSourceValue(
    input,
    binding.source,
    binding.entry.node,
    [],
    true,
  );
  return binding.source.unboundItem ||
    input.writtenItemFolds?.has(binding.source.slot)
    ? { position, current, pendingInput: binding.source, value }
    : { position, current, slot: binding.source.slot, value };
};
