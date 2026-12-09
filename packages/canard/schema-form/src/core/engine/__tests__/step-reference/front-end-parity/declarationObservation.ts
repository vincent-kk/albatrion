/** One ordered declaration as seen at a data address. */
export interface DeclarationObservation {
  /** Authored JSON pointer. */
  source: string;
  /** Shape owner or overlay, with its disjunctive context. */
  kind: string;
  /** Authored settings and scoped expressions on this contribution. */
  settings: readonly string[];
  /** Conjunctions, with dependencies ordered as at compilation. */
  gates: readonly GateObservation[];
}

/** One guard within a declaration's conjunction. */
export interface GateObservation {
  /** Condition kind and precise authored position. */
  kind: string;
  /** Whether this is the else selector. */
  negated: boolean;
  /** Concrete read addresses, in registration order. */
  reads: string[];
  /** Applicability prerequisites of an addressed field condition. */
  appliesWhen?: readonly GateObservation[];
}

/** Declarations sorted at every statically declared field occurrence. */
export type OccurrenceDeclarations = Map<string, DeclarationObservation[]>;
