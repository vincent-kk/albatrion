import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { FoldProjection } from '../../types/foldProjection';
import { accumulateSelectedTypes } from '../selection/accumulateSelectedTypes';
import { readStructuralTypes } from '../selection/readStructuralTypes';
import type { prepareFieldProjection } from './prepareFieldProjection';

/**
 * Resolve a position's intersection before any candidate interprets a source or composes children.
 * @param folds - Local declaration selections of the position's authored candidates
 * @param fold - The position's held source and the fold providing it
 * @returns The single reading and types when multiple folds contribute, if a matching fold or holder exists
 */
export const resolvePositionFolds = (
  folds: readonly ReturnType<typeof prepareFieldProjection>[],
  fold: FoldProjection | undefined,
) => {
  const live = folds.filter(({ isLive }) => isLive);
  if (live.length < 2) return undefined;
  const position = live
    .slice(1)
    .reduce(
      accumulateSelectedTypes,
      accumulateSelectedTypes(undefined, live[0]),
    );
  const holder = fold?.slot ?? fold?.pendingInput?.slot;
  if (!position.hasTypeConflict) {
    const kind = foldAllowedTypes(position.types);
    const index = folds.findIndex(
      ({ template }) => foldAllowedTypes(template.schemaType) === kind,
    );
    if (index >= 0) return { index, ...position };
  }
  const kept = folds.findIndex(
    ({ isLive, bound }) => isLive && bound.slot === holder,
  );
  if (kept >= 0)
    return {
      index: kept,
      types: position.hasTypeConflict
        ? readStructuralTypes(folds[kept].template)
        : position.types,
      hasTypeConflict: position.hasTypeConflict,
    };
  return undefined;
};
