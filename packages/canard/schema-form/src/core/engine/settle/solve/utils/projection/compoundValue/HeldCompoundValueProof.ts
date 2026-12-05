import type { CompoundValuePages } from './CompoundValuePages';

/** A sealed compound or opaque value supplied by a completed formula register. */
export type HeldCompoundValueProof =
  | { readonly kind: 'pages'; readonly pages: CompoundValuePages }
  | { readonly kind: 'opaque'; readonly reference: object };
