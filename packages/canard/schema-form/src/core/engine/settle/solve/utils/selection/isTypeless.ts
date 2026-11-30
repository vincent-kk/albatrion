import type { PropertyDeclaration } from '../../../../blueprint';

/** The parts of a selected declaration that decide whether it may contribute type facets. */
type FacetSource = Pick<PropertyDeclaration, 'scope' | 'context' | 'gates'>;

/**
 * Tell whether a selected declaration contributes no type facets (`type`, literal kinds, `nullable`).
 * An unguarded alternative at the field gives none, and neither does a declaration-only copy, such as an ungated
 * copy of a discriminator key, while the field also has a conditional conjunction declaration that types it.
 * @param declaration - One selected declaration of the field
 * @param hasConjunctionShape - Whether the field's template has a node-scope conjunction declaration
 * @returns True when the declaration's schema must not type the field
 */
export const isTypeless = (
  { scope, context, gates }: FacetSource,
  hasConjunctionShape: boolean,
): boolean =>
  context === 'declaration' &&
  (scope === 'fragment' ? gates.length === 0 : hasConjunctionShape);
