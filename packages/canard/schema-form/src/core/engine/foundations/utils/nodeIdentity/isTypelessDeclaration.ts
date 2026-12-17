import {
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
} from '@/schema-form/core/engine/foundations/constants/declaration';

/** Authored flags that can rule out type evidence before selection. */
type FacetSource = {
  /** Whether this contribution governs a node or a declaration fragment. */
  readonly scope: 'node' | 'fragment';
  /** Whether it participates with other selected declarations. */
  readonly context: 'conjunction' | 'declaration';
  /** Whether this is a synthetic discriminator tag copy. */
  readonly isAdmissionOnly?: true;
};

/**
 * Reject type evidence from an authored contribution that can never supply it.
 * @param declaration - A declaration before its gate decisions are known.
 * @returns Whether the declaration is an admission copy or a plain alternative fragment.
 */
export const isTypelessDeclaration = ({
  scope,
  context,
  isAdmissionOnly,
}: FacetSource): boolean =>
  isAdmissionOnly === true ||
  (context === DECLARATION_CONTEXT_DECLARATION && scope === DECLARATION_SCOPE_FRAGMENT);
