import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';

/**
 * Mark input written at an array position with no current fold as the input of
 * the fold the next Solve selects there, so the entering fold receives it instead of the
 * written slot keeping it as its own retained source.
 * @param parent - Array template owning the position; absent or a named child leaves the source as it is
 * @param source - Fold slot the write resolved to at the position
 * @returns The source marked as unbound when its position has several folds and no current binding
 */
export function markItemInput(
  parent: BlueprintNode | undefined,
  source: FieldSource,
): FieldSource {
  const index = source.path.at(-1);
  return parent !== undefined &&
    typeof index === 'number' &&
    getItemEntries(parent, index).length > 1 &&
    !source.isCurrentItemFold
    ? { ...source, unboundItem: true }
    : source;
}
