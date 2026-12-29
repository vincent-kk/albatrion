import type { PropertyDeclaration } from './node';

/** What decides whether a declaration supplies settings at its address. */
export interface SupplierFacts
  extends Pick<
    PropertyDeclaration,
    'role' | 'context' | 'scope' | 'isShapePart' | 'isUnstatedTag'
  > {
  /** Whether it only admits the values of a tag. */
  readonly isAdmissionOnly?: boolean;
}
