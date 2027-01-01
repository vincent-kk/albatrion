import type { BlueprintSchema } from '../../../../../structures/blueprint';

/** An authored object a position path can be written relative to. */
export interface ReadingBase {
  /** The authored object. */
  readonly schema: BlueprintSchema;
  /** Its canonical `#`-rooted pointer in the authored document. */
  readonly pointer: string;
  /** Whether this is the root read as "no reference on the way", whose base host must be the root node. */
  readonly isRootWithoutReference: boolean;
}

/**
 * Bases by the positions table steps reach inside them, with what the object at each position
 * holds. Each list holds a base once, and the root read without a reference, when listed, first.
 */
export interface RestPositions {
  /** Bases by the key of a rest path followed by a keyword the object at its end holds. */
  readonly keywords: ReadonlyMap<string, readonly ReadingBase[]>;
  /** Bases by the key of a rest path whose end is the schema `false`. */
  readonly falseEnds: ReadonlyMap<string, readonly ReadingBase[]>;
}

/** What routing reads from one blueprint's authored document, computed once per blueprint. */
export interface RouteIndex {
  /** Whether the form has a branch of a `oneOf` or an `anyOf`. Without one no schema can be left unselected. */
  readonly hasUnionBranches: boolean;
  /** The objects on the chains of the `$ref` occurrences written with one reference, each once, indexed by the reference's decoded segments. */
  readonly chains: ReadonlyMap<string, readonly ReadingBase[]>;
  /** Positions inside the root and every chain object. */
  readonly positions: RestPositions;
  /** Canonical pointers of the open roots; every object at or below one is open. Null when every object is open. */
  readonly openRoots: ReadonlySet<string> | null;
  /** Binding sources by reference target identity; an unknown source is represented by null. */
  readonly referenceApplications: ReadonlyMap<
    object,
    ReadonlySet<object | null>
  >;
}
