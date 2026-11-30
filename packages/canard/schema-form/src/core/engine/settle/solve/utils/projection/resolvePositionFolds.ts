import type { SchemaTypeName } from '../../../../blueprint';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectedField } from '../../types/projectedField';
import { accumulateSelectedTypes } from '../selection/accumulateSelectedTypes';
import { readStructuralTypes } from '../selection/readStructuralTypes';

/**
 * Publish an array position whose live item-kind folds share no kind as one conflicting field.
 * The position's type list is the accumulation over its live folds (`MODEL.md` Selection and
 * facets); an empty one selects no fold, so the fold holding the position's source stays its
 * only live fold, read under its static type, and the other folds leave the position.
 * @param folds - Projections of every item-kind fold of one position, in authored order
 * @param fold - The position's held source and the fold providing it
 * @param reproject - Project fold `index` again: live under `types`, or not live without them
 * @returns The position's projections, unchanged unless their live folds conflict
 */
export const resolvePositionFolds = (
  folds: readonly ProjectedField[],
  fold: FoldProjection | undefined,
  reproject: (
    index: number,
    types?: readonly SchemaTypeName[],
  ) => ProjectedField,
): readonly ProjectedField[] => {
  const live = folds.filter(({ isLive }) => isLive);
  if (live.length < 2) return folds;
  const position = live.reduce<ReturnType<typeof accumulateSelectedTypes> | undefined>(
    accumulateSelectedTypes,
    undefined,
  );
  const holder = fold?.slot ?? fold?.pendingInput?.slot;
  const kept = folds.findIndex(
    ({ isLive, source }) => isLive && source.slot === holder,
  );
  if (!position?.hasTypeConflict || kept < 0) return folds;
  return folds.map((field, index) =>
    index === kept
      ? reproject(index, readStructuralTypes(field.template))
      : field.isLive
        ? reproject(index)
        : field,
  );
};
