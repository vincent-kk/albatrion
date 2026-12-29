import type { SchemaTypeName } from '../../../foundations/types/schemaType';

/** A branch of the `oneOf` or `anyOf` of a field that neither a condition nor a tag chooses. */
export interface OpenAlternative {
  /** The types that the branch, the target of its reference and its `allOf` write have in common; absent when none does. */
  readonly types?: readonly SchemaTypeName[];
  /** Its own alternatives. */
  readonly groups: readonly AlternativeGroup[];
  /** A condition chooses pieces inside it (`PropertyDeclaration.within`), which narrow it while they apply. */
  readonly hasPieces: boolean;
}

/** The open branches of one `oneOf` or `anyOf`. A value has a type of one of them. */
export type AlternativeGroup = readonly OpenAlternative[];
