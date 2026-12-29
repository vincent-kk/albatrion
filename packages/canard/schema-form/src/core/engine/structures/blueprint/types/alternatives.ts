import type { SchemaTypeName } from '../../../foundations/types/schemaType';
import type { BlueprintGate } from './node';

/** A branch of the `oneOf` or `anyOf` of a field that neither a condition nor a tag chooses. */
export interface OpenAlternative {
  /** The types that the branch, the target of its reference and its `allOf` write have in common; absent when none does. */
  readonly types?: readonly SchemaTypeName[];
  /** Its own alternatives. */
  readonly groups: readonly AlternativeGroup[];
  /** The pieces that a condition chooses inside it (`PropertyDeclaration.within`), which narrow it while they apply. */
  readonly pieces: readonly ChosenPiece[];
  /** The open alternative, or the piece in one, that holds it, when one does. */
  readonly around?: OpenAlternative | ChosenPiece;
}

/** A piece that a condition chooses inside an open alternative. It has no pieces: each is one of that alternative. */
export interface ChosenPiece extends OpenAlternative {
  /** The conditions that choose it, outermost first, without those that the alternative around it stands under itself. */
  readonly gates: readonly BlueprintGate[];
}

/** The open branches of one `oneOf` or `anyOf`. A value has a type of one of them. */
export type AlternativeGroup = readonly OpenAlternative[];
