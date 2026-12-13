/** Compatibility shape for incidence assertions whose v1 index is unavailable. */
type EquationReadIndex = Record<
  'publishedPointers' | 'rawPointers' | 'inheritedPointers' | 'initialPointers' | 'strategyPointers',
  readonly string[]
> & Record<
  'published' | 'raw' | 'inherited' | 'defaults' | 'initial' | 'strategy' | 'admission' | 'suffixes',
  ReadonlyMap<string, readonly number[]>
>;

/** The rule coordinates requested by existing incidence assertions. */
type Equation = {
  readonly rule: { pointer: string; rawTarget?: string } | { host: string; rawTarget?: string };
};

/** Invocation counts and the first divergence in one test history. */
export const graphObservation: {
  /** Number of Solve entries. */
  solves: number;
  /** Number of Solves that reached a second layout. */
  discoveryRestarts: number;
  /** Optional inspection on a witness whose addresses correspond to reference declarations. */
  inspect?: (
    equations: readonly Equation[],
    edges: readonly (readonly number[])[],
  ) => void;
  /** Number of discovered layouts with compared edges. */
  layouts: number;
  /** Whether to register bound readers from the last ordinal down. */
  reverseRegistration?: boolean;
  /** Optional inspection of a fresh layout's actual incidence buckets. */
  inspectIndex?: (index: EquationReadIndex) => void;
  /** Number of layouts whose graph contains a self-edge. */
  selfEdges: number;
  /** Number of layouts with distinct positions of the same declaration. */
  repeatedBindings: number;
  /** First failed differential assertion, even across observed operation exits. */
  failure?: unknown;
} = {
  solves: 0,
  discoveryRestarts: 0,
  layouts: 0,
  selfEdges: 0,
  repeatedBindings: 0,
};
