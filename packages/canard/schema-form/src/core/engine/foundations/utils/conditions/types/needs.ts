/** What must hold for a declaration to apply, with every condition left abstract. */
export interface Needs {
  /** The conditions that must hold or fail, by their names. */
  readonly fixedAnswers: ReadonlyMap<string, boolean>;
  /** The joined conditions. Of each one the needs of one way must hold. */
  readonly joinedNeeds: readonly JoinedNeeds[];
}

/** What the ways of one joined condition need. */
export interface JoinedNeeds {
  /** Equal for two that ask the same. */
  readonly name: string;
  /** One of them has to hold. */
  readonly ways: readonly Needs[];
}

/** What holds on one way through the joined conditions that were followed so far. */
export interface Held {
  /** The conditions with the answer the way needs, by name. */
  readonly fixedAnswers: ReadonlyMap<string, boolean>;
  /** The joined conditions that hold, followed or not. */
  readonly names: ReadonlySet<string>;
  /** Those of them of which no way is chosen yet. */
  readonly open: readonly JoinedNeeds[];
}
