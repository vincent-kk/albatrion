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
}

/** A way to a piece that a condition chooses inside an open alternative. */
export interface ChosenPiece {
  /** The conditions of the way, behind those of what holds the piece. */
  readonly gates: readonly BlueprintGate[];
  /** What the piece says about the types of the alternative while they hold. */
  readonly place: OpenAlternative;
}

/** The open branches of one `oneOf` or `anyOf`. A value has a type of one of them. */
export type AlternativeGroup = readonly OpenAlternative[];

/** What one way to a declaration (`SchemaFragment.ways`) means for the children the declaration gives. */
export interface BranchWay {
  /** A declaration of the same field holds the declaration on this way. */
  readonly isHeld: boolean;
  /** What the declaration says about types where the way makes it an open alternative that can leave a type out. */
  readonly opens?: OpenAlternative;
  /** What it says about types where a condition of the way chooses it inside an open alternative. */
  readonly chosen?: OpenAlternative;
}
