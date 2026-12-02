/** The parts of a selected declaration that decide whether it may contribute type facets. */
type FacetSource = {
  /** Whether this contribution governs a node or a declaration fragment. */
  readonly scope: 'node' | 'fragment';
  /** Whether it participates with other selected declarations. */
  readonly context: 'conjunction' | 'declaration';
  /** Authored conditions on the contribution. */
  readonly gates: readonly unknown[];
};

/**
 * Tell whether a selected declaration contributes no type facets (`type`, literal kinds, `nullable`).
 * An unguarded alternative at the field gives none, and neither does a declaration-only copy, such as an ungated
 * copy of a discriminator key, while the field also has a conditional conjunction declaration that types it.
 * @param declaration - One selected declaration of the field
 * @param hasConjunctionShape - Whether the field's template has a node-scope conjunction declaration
 * @returns True when the declaration's schema must not type the field
 */
export const isTypelessDeclaration = (
  { scope, context, gates }: FacetSource,
  hasConjunctionShape: boolean,
): boolean =>
  context === 'declaration' &&
  (scope === 'fragment' ? gates.length === 0 : hasConjunctionShape);
