import type { BlueprintChildEntry } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { findItemBinding } from '../../../utils/sources/findItemBinding';
import { hasItemKindFolds } from '../../../utils/sources/hasItemKindFolds';
import { itemPositionKey } from '../../../utils/sources/itemPositionKey';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedSourceValue } from './readSelectedSourceValue';

/**
 * Read a fold's held source once per position, before interpreting a candidate. A fold the
 * calculation switched to resumes its retained source when the position leaves a current fold;
 * pending input, or the supplied input of a position without a binding, stays the source read in
 * the switched slot, since an entering fold receives supplied input.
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
  if (!hasItemKindFolds(entries)) return undefined;
  const { input } = state;
  const position = itemPositionKey(parent.slot, index);
  const path = [...parent.path, index];
  const readSlot = ({ node }: BlueprintChildEntry) =>
    input.resolveSourceSlot(path, node.id, parent.slot);
  const binding =
    findItemBinding(entries, (entry) => input.sources.get(readSlot(entry))) ??
    readUnmarkedInput();
  const current = binding?.source.isCurrentItemFold
    ? binding.source.slot
    : undefined;
  const switched = state.folds.get(position);
  const pendingInput =
    binding &&
    (!binding.source.isCurrentItemFold ||
      input.suppliedItemSlots?.has(binding.source.slot))
      ? binding.source
      : undefined;
  if (switched !== undefined && binding && !pendingInput) {
    const entry = entries.find((candidate) => readSlot(candidate) === switched);
    const source = input.sources.get(switched);
    return {
      position,
      current,
      slot: switched,
      initialSlot: switched,
      value:
        source &&
        entry &&
        readSelectedSourceValue(
          input,
          source,
          entry.node,
          [],
          true,
          entries.map(({ node }) => node),
        ),
    };
  }
  const value = binding
    ? readSelectedSourceValue(
        input,
        binding.source,
        binding.entry.node,
        [],
        true,
        entries.map(({ node }) => node),
      )
    : supplied;
  const slot = switched ?? (pendingInput ? undefined : binding?.source.slot);
  return {
    position,
    current,
    ...(slot !== undefined && { slot }),
    ...(pendingInput && { pendingInput }),
    initialSlot: slot ?? pendingInput?.slot ?? readSlot(entries[0]),
    value,
  };

  /**
   * Find supplied input installed through an alternative that provided just one candidate.
   * @returns Its source when there is exactly one installed candidate
   */
  function readUnmarkedInput() {
    const supplied = entries.flatMap((entry) => {
      const source = input.sources.get(readSlot(entry));
      return source ? [{ entry, source }] : [];
    });
    return supplied.length === 1 ? supplied[0] : undefined;
  }
};
