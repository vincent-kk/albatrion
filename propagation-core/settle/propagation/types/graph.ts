/** Static graph of one authored schema: one occurrence per field, flag, gate and read context key (root = 0). */
export interface Graph {
  /** Number of occurrences of the template, its own only (externals come after). */
  count: number;
  /** Schema pointer of each occurrence. */
  pointer: string[];
  /** Parent occurrence of each occurrence (-1 for the root). */
  parent: number[];
  /** Property name or index key of each occurrence under its parent. */
  key: string[];
  /** Occurrence kind of each occurrence (OBJECT, LEAF, ARRAY, FLAG, CONTEXT, GATE, VIRTUAL). */
  kind: number[];
  /** Nesting depth of each occurrence within the template. */
  depth: number[];
  /** Greatest depth in the template. */
  maxDepth: number;
  /** Child occurrences of each occurrence. */
  children: number[][];
  /** Source slot of each occurrence: one per address (parent, key), shared by the occurrences declared there. */
  slot: number[];
  /** Occurrences of each child name; several only for names declared by branches with different node types. */
  childByKey: (Map<string, number[]> | null)[];
  /** Occurrences declared at each schema pointer. */
  byPointer: Map<string, number[]>;
  /** Declared default of each occurrence (undefined when none). */
  defaults: unknown[];
  /** A member's group default: [group active gate or -1, element] (null when no group declares one). */
  groupDefault: ([number, unknown] | null)[];
  /** Derivation of each derived occurrence, from its read values to its result (null when not derived). */
  formula: (((values: unknown[]) => unknown) | null)[];
  /** Local indices each occurrence reads; an index at or above `count` stands for an external. */
  reads: number[][];
  /** Occurrences that read each occurrence. */
  readers: number[][];
  /** Propagation rank of each occurrence. */
  rank: number[];
  /** Visible flag of each field (-1 when none). */
  flagOf: number[];
  /** Owner field of each visible flag (-1 otherwise). */
  owner: number[];
  /** Own `controls.active` gate of a field (-1 when none). */
  ownGate: number[];
  /** Branch gates of a field, any of which admits it; null when an ungated declaration admits it. */
  branchGates: (number[] | null)[];
  /** Fields whose liveness a gate decides directly. */
  gated: number[][];
  /** [context key, occurrence] pairs of the context keys some expression reads. */
  contextSlots: [string, number][];
  /** Nesting level: 0 for the form, enclosing level + 1 for an item template. */
  level: number;
  /** Item template of each array occurrence (null otherwise). */
  template: (Graph | null)[];
  /** Enclosing-graph ids this template reads; local index count + e stands for externals[e]. */
  externals: number[];
  /** Resolves a pointer or context name outside this template into the enclosing graph (null for the form). */
  outer: ((abs: string, context: string | null) => number) | null;
  /** Operation scratch: the read values of the formula being evaluated, by local index. */
  view: unknown[];
  /** Loop each formula occurrence belongs to (-1 when none). */
  loopOf: number[];
  /** Members of each loop, in declaration occurrence order. */
  loops: number[][];
  /** Occurrences declared earlier at the same address with another node type; null when none. */
  twinsBefore: (number[] | null)[];
  /** Occurrences declared later at the same address with another node type; null when none. */
  twinsAfter: (number[] | null)[];
  /** Member names of a virtual group occurrence (null for other kinds). */
  members: (string[] | null)[];
  /** Virtual groups declared by each object occurrence. */
  groups: number[][];
  /** Own `unsetOnInactive` setting of each occurrence (undefined when not declared). */
  unset: (boolean | undefined)[];
  /** Own `inactiveValue` of each occurrence, meaningful where `hasInactiveValue` is true. */
  inactiveValue: unknown[];
  /** Whether each occurrence declares an `inactiveValue`. */
  hasInactiveValue: boolean[];
  /** Accepted kinds of each value field as `K_*` bits, 0 for a branch container. */
  accept: number[];
  /** Node type (`NT_*`) of each field. */
  ntype: number[];
  /** `controls.injectTo` handler of a value field of the form (null otherwise). */
  inject: (((value: unknown, context: unknown) => unknown) | null)[];
  /** A container whose output is produced during Solve (read by an expression, or under such a container). */
  produced: boolean[];
  /** The virtual groups each member occurrence belongs to (empty for a non-member). */
  memberGroups: number[][];
  /** Prefix templates of a tuple array occurrence (null for a list or a non-array). */
  prefix: (Graph[] | null)[];
  /** The cross-region loop an occurrence of this graph belongs to (null when none). */
  xmember: (XLoop | null)[];
}

/** A loop across an array boundary: G in the enclosing graph g, Y in the item template T of array A. */
export interface XLoop {
  /** The enclosing graph holding the loop's outer members. */
  g: Graph;
  /** The array occurrence in `g` whose item template holds the inner members. */
  array: number;
  /** The loop's members in `g`, as local indices. */
  G: number[];
  /** The item template of `array`. */
  T: Graph;
  /** The loop's members in `T`, as local indices. */
  Y: number[];
}
