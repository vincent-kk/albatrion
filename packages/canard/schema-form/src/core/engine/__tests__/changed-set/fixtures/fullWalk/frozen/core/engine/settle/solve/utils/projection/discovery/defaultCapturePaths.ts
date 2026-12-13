// Frozen for judge W from src/core/engine/settle/solve/utils/projection/discovery/defaultCapturePaths.ts at 544b08ba1.
// The product's projection fills this registry; the copy reads the product's object, not a copy.
import { defaultCapturePaths } from '@/schema-form/core/engine/settle/solve/utils/projection/discovery/defaultCapturePaths';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';

/** Public branches that can supply a candidate or affect a load proposal. */
interface DefaultCapturePaths {
  /** An authored declaration at this address can select a default. */
  readonly hasPotentialDefault: boolean;
  /** Child branches with defaults, in their public projection order. */
  readonly defaults?: Iterable<ProjectedField>;
  /** Child branches with defaults or load-protected formulas. */
  readonly load?: Iterable<ProjectedField>;
  /** Whether the branch needs capture with no load scope. */
  readonly hasOrdinaryCandidate: boolean;
}

/** Formula-only leaves have no default or descendant entries of their own. */
const DERIVED_ONLY: DefaultCapturePaths = {
  hasPotentialDefault: false,
  hasOrdinaryCandidate: false,
};

/**
 * Read capture evidence, borrowing the formula-only marker from the field's selection.
 * @param field - Projected occurrence with its current selected formula
 * @returns The default and load frontier at this occurrence
 */
export function readDefaultCapturePaths(field: ProjectedField): DefaultCapturePaths | undefined {
  return defaultCapturePaths.get(field) ??
    (field.template.kind !== 'virtual' && field.derivedChoice?.value !== undefined
      ? DERIVED_ONLY : undefined);
}
