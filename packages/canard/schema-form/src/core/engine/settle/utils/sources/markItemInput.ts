import type { BlueprintNode } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { hasItemKindFolds } from './hasItemKindFolds';
import { readStorageEntries } from './readStorageEntries';

/**
 * Mark input written at an array position with no current fold as the input of
 * the fold the next Solve selects there, so the entering fold receives it instead of the
 * written slot keeping it as its own retained source.
 * @param parent - Array layouts owning the position
 * @param source - Fold slot the write resolved to at the position
 * @returns The source marked as unbound when its position has several folds and no current binding
 */
export function markItemInput(
  parent: BlueprintNode | readonly BlueprintNode[] | undefined,
  source: FieldSource,
): FieldSource {
  const index = source.path.at(-1);
  return parent !== undefined &&
    typeof index === 'number' &&
    hasItemKindFolds(
      readStorageEntries('id' in parent ? [parent] : parent, index),
    ) &&
    !source.isCurrentItemFold
    ? { ...source, unboundItem: true }
    : source;
}
