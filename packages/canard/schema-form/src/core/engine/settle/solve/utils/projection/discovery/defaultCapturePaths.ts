import type { ProjectedField } from '../../../types/projectedField';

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

/** Capture evidence scoped to the projected occurrence that produced it. */
export const defaultCapturePaths = new WeakMap<ProjectedField, DefaultCapturePaths>();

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
