import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { FoldProjection } from '../../types/foldProjection';
import { accumulateSelectedTypes } from '../selection/accumulateSelectedTypes';
import { compareDeclarations } from '../selection/compareDeclarations';
import { readStructuralTypes } from '../selection/readStructuralTypes';
import type { prepareFieldProjection } from './prepareFieldProjection';

/** One fold's selection at the position, as `prepareFieldProjection` returns it. */
type FoldSelection = ReturnType<typeof prepareFieldProjection>;

/**
 * Solve an array position with several item folds as one field, then choose the fold that stores
 * its source (`MODEL.md` Selection and facets; Field instances and sources). The selected
 * declarations are those of every fold, merged in declaration order; the type list is their
 * intersection; the fold is the one of the solved kind, or the current fold when the intersection
 * is empty or no fold of that kind exists.
 * @param folds - Each authored fold's binding and selection at the position, in authored order;
 *   at least one
 * @param fold - The position's held source, its current fold and its unbound input, when installed
 * @returns The chosen fold's binding carrying the position's merged selection, types and conflict;
 *   `bindsFold` is false when the position has neither a fold of the solved kind nor a current fold,
 *   so the solution records no binding; `hasCombinedTypes` when declarations of several folds were
 *   selected
 */
export const solvePositionField = (
  folds: readonly FoldSelection[],
  fold: FoldProjection | undefined,
): FoldSelection & {
  readonly bindsFold: boolean;
  readonly hasCombinedTypes: boolean;
} => {
  const live = folds.filter(({ isLive }) => isLive);
  const solved = live.reduce<
    ReturnType<typeof accumulateSelectedTypes> | undefined
  >(accumulateSelectedTypes, undefined);
  const kind =
    solved && !solved.hasTypeConflict
      ? foldAllowedTypes(solved.types)
      : undefined;
  const matching =
    kind === undefined
      ? -1
      : folds.findIndex(
          ({ template }) => foldAllowedTypes(template.schemaType) === kind,
        );
  const held = folds.findIndex(({ bound }) => bound.slot === fold?.initialSlot);
  const chosen = folds[matching >= 0 ? matching : Math.max(0, held)];
  const bindsFold = matching >= 0 || fold?.current !== undefined;
  const declarations = mergeDeclarations(
    folds.map(({ declarations }) => declarations),
  );
  if (!solved)
    return { ...chosen, declarations, bindsFold, hasCombinedTypes: false };
  return {
    ...chosen,
    isLive: true,
    declarations,
    selected: mergeDeclarations(live.map(({ selected }) => selected)),
    types: solved.hasTypeConflict
      ? readStructuralTypes(chosen.template)
      : solved.types,
    hasTypeConflict: solved.hasTypeConflict,
    bindsFold,
    hasCombinedTypes: live.length > 1,
  };
};

/**
 * Merge the declarations of several folds in declaration order, once each: an owner's control for
 * the position reaches every fold with the same identity.
 * @param lists - Each fold's declarations, each list in any order
 * @returns One list sorted by declaration order without a repeated identity
 */
const mergeDeclarations = (
  lists: readonly (readonly BoundDeclaration[])[],
): BoundDeclaration[] => {
  const merged: BoundDeclaration[] = [];
  for (const list of lists)
    for (const declaration of list)
      if (!merged.some(({ id }) => id === declaration.id))
        merged.push(declaration);
  return merged.sort(compareDeclarations);
};
