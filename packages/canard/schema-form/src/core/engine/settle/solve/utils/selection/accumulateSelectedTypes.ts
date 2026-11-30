import { intersectAllowedTypes } from '../../../../blueprint';
import type { SchemaTypeName } from '../../../../blueprint';

/** The type list of one field's selected declarations and whether they conflict. */
interface SelectedTypes {
  /** Ordered accepted kinds; empty only when the contributions share no kind. */
  readonly types: readonly SchemaTypeName[];
  /** Whether some contribution met an empty intersection. */
  readonly hasTypeConflict?: boolean;
}

/**
 * Accumulate the type list of one field across the projections that declare it
 * (`MODEL.md` Selection and facets): the alternatives of one instance, or the live
 * item-kind folds of one array position.
 * @param earlier - Accumulation over the projections met before, absent for the first
 * @param later - Types and conflict flag of the next projection
 * @returns The ordered intersection, and a conflict when any step met an empty one
 */
export const accumulateSelectedTypes = (
  earlier: SelectedTypes | undefined,
  later: SelectedTypes,
): { readonly types: readonly SchemaTypeName[]; readonly hasTypeConflict: boolean } => {
  const types =
    (earlier && intersectAllowedTypes(earlier.types, later.types)) ??
    later.types;
  return {
    types,
    hasTypeConflict:
      later.hasTypeConflict === true ||
      earlier?.hasTypeConflict === true ||
      types.length === 0,
  };
};
