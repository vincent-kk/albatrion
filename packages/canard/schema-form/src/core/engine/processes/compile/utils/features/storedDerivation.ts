/** One authored contributor to the data address filter. */
export interface StoredDerivation {
  /** Authored schema object with its control and structural keywords. */
  readonly schema: Readonly<Record<string, unknown>>;
  /** A fragment's rules address its children. */
  readonly isFragment: boolean;
}

/** Static virtual target and the real properties it binds. */
export interface StoredVirtualTarget {
  /** Name used by addressed controls. */
  readonly name: string;
  /** Literal property keys in the virtual tuple. */
  readonly members: readonly string[];
  /** Whether the group itself declares a derived formula. */
  readonly hasDerivation: boolean;
}
