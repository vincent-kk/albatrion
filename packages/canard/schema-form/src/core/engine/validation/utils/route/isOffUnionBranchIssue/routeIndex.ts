import type { BlueprintSchema } from '../../../../blueprint';

/** An authored object a position path can be written relative to. */
export interface ReadingBase {
  /** The authored object. */
  readonly schema: BlueprintSchema;
  /** Its canonical `#`-rooted pointer in the authored document. */
  readonly pointer: string;
  /** Whether this is the root read as "no reference on the way", whose base host must be the root node. */
  readonly isRootWithoutReference: boolean;
}

/** What routing reads from one blueprint's authored document, computed once per blueprint. */
export interface RouteIndex {
  /** The objects a `$ref` occurrence leads to, its chain, per occurrence, indexed by the occurrence's decoded reference segments. */
  readonly chains: ReadonlyMap<string, readonly (readonly ReadingBase[])[]>;
  /** Bases at which a rest path exists through table steps, indexed by that rest path: the root and every chain object. */
  readonly positions: ReadonlyMap<string, readonly ReadingBase[]>;
  /** Canonical pointers of the open roots; every object at or below one is open. Null when every object is open. */
  readonly openRoots: ReadonlySet<string> | null;
  /** Parent fragment identities of each fragment, by fragment identity. */
  readonly parents: ReadonlyMap<number, readonly number[]>;
}
