/** What must hold for a declaration to apply, with every condition left abstract. */
export interface Needs {
  /** The conditions that must hold or fail, by their names. */
  readonly fixed: ReadonlyMap<string, boolean>;
  /** The joined conditions. Of each one the needs of one way must hold. */
  readonly joined: readonly JoinedNeeds[];
}

/** What the ways of one joined condition need. */
export interface JoinedNeeds {
  /** Equal for two that ask the same. */
  readonly name: string;
  readonly ways: readonly Needs[];
}

/** What holds on one way through the joined conditions that were followed so far. */
export interface Held {
  readonly fixed: ReadonlyMap<string, boolean>;
  /** The joined conditions that hold, followed or not. */
  readonly names: ReadonlySet<string>;
  /** Those of them of which no way is chosen yet. */
  readonly open: readonly JoinedNeeds[];
}
