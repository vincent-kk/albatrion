import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';

/**
 * Mark input written at an array position whose item-kind fold is not live as the input of
 * the fold the next Solve selects there, so the entering fold receives it instead of the
 * written slot keeping it as its own retained source.
 * @param parent - Array template owning the position; absent or a named child leaves the source as it is
 * @param source - Fold slot the write resolved to at the position
 * @param baseline - Completed solution preceding the write
 * @returns The source, marked as unbound input when the position has several folds and none of them owns it live
 */
export function markItemInput(
  parent: BlueprintNode | undefined,
  source: FieldSource,
  baseline: SolvedBaseline,
): FieldSource {
  const index = source.path.at(-1);
  return parent !== undefined &&
    typeof index === 'number' &&
    getItemEntries(parent, index).length > 1 &&
    (source.instance === undefined || !baseline.fields.has(source.instance))
    ? { ...source, unboundItem: true }
    : source;
}
