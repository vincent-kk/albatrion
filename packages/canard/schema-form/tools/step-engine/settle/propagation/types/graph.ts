import type { BudgetDeclaration } from './budgetParticipant';
import type { BoundGate, SelectionPlan } from './selection';

import type { GraphAdmission } from './graphAdmission';
import type { PositionAddress as PositionAddressOf } from './positionAddress';
import type { XLoop as LoopOf } from './crossRegionLoop';

/** The address of a position cell across graph boundaries. */
export type PositionAddress = PositionAddressOf<Graph>;

/** The members of a loop spanning a graph and its item template. */
export type XLoop = LoopOf<Graph>;

/** Static graph of one authored schema: one occurrence per field, flag, gate and read context key (root = 0). */
export interface Graph extends GraphAdmission<Graph> {
  /** Selection plans indexed by each field twin and the selector occurrence. */
  selections?: Map<number, SelectionPlan>;
  /** Conditions bound by authored identity and host. */
  boundGates?: Map<number, BoundGate>;
  /** Attached equation coordinates. A bound reader returns null for a cell with no authored rule to charge. */
  equationDeclarations?: Map<number, (form: import('./form').Form, id: number) => BudgetDeclaration | null>;
  /** Arguments needing a resolved owner or a raw source, keyed by the consuming equation and read coordinate. */
  gateArgumentReads?: Map<number, ReadonlyMap<number, boolean>>;
  /** Waiting gates within this template, nearest field first. The default list adds only the target's own default gates. */
  waitingGates?: Map<number, { readonly read: readonly number[]; readonly withDefault: readonly number[] }>;
  /** Waiting gates exist above this item template's boundary. */
  hasOuterWaitingGates?: boolean;
  /** At least one gate in the compiled root can participate in the default waiting relation. */
  hasWaitingGates?: boolean;
  /** Gate readers of a slot's raw source. */
  rawReaders?: Map<number, number[]>;
  /** Whole-host guards by source slot, reached by descendant source writes. */
  storedHostReaders?: Map<number, number[]>;
  /** Whether any template needs to wake whole-host guards on descendant writes. */
  hasStoredHostReaders?: boolean;
  /** Source writer selected for the mounted root's reader declarations. */
  markSource?: (form: import('./form').Form, slot: number) => void;
  /** Names of dynamically selected flag occurrences. */
  flagNames?: Map<number, "visible" | "readOnly" | "disabled">;
  /** Queued formulas and presentation rules whose attachment a selection decides. */
  selectedRules?: Set<number>;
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
  /** Child occurrences of each occurrence. */
  children: number[][];
  /** Source slot of each occurrence: one per address (parent, key), shared by the occurrences declared there. */
  slot: number[];
  /** Occurrences of each child name; several only for names declared by branches with different node types. */
  childByKey: (Map<string, number[]> | null)[];
  /** Named input routes and their ordered own-key snapshots by declaring coordinate. */
  copyObject?: ({ readonly named: ReadonlyMap<string, number[]>; readonly order: readonly string[] } | undefined)[];
  /** Array input route for each coordinate, or -1 when no layout declares one. */
  copyArrayAt?: number[];
  /** Output placement selected by the declared layout at each coordinate. */
  placeChild?: ((form: import('./form').Form, id: number, read?: (id: number) => unknown) => unknown)[];
  /** Output placement of a layout after its selection has been resolved. */
  placeResolvedChild?: Graph['placeChild'];
  /** Path view selected by the projection declared at each coordinate. */
  readView?: ((form: import('./form').Form, id: number, value: unknown) => unknown)[];
  /** Source installation selected for each compiled storage layout. */
  installValue?: ((form: import('./form').Form, id: number, value: unknown, whole: boolean) => void)[];
  /** Acceptance reader for each compiled value field. */
  readAccepted?: Graph['readView'];
  /** Occurrences declared at each schema pointer. */
  byPointer: Map<string, number[]>;
  /** Declared default of each occurrence (undefined when none). */
  defaults: unknown[];
  /** Fields with a potential default, null when indexed and empty, or absent before indexing a raw layout. */
  defaultFields?: Set<number> | null;
  /** A member's group default: [group active gate or -1, element] (null when no group declares one). */
  groupDefault: ([number, unknown] | null)[];
  /** Derivation of each derived occurrence, from its read values to its result (null when not derived). */
  formula: (((values: unknown[]) => unknown) | null)[];
  /** Local indices each occurrence reads; an index at or above `count` stands for an external. */
  reads: number[][];
  /** Occurrences that read each occurrence. */
  readers: number[][];
  /** Argument readers selected for each compiled equation. */
  readConsumed?: ((form: import('./form').Form, id: number, graph: Graph, local: number) => unknown[])[];
  /** Evaluation rule selected for each compiled equation. */
  evaluate?: ((form: import('./form').Form, id: number, consumed: unknown[], graph: Graph, local: number) => unknown)[];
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
  inject: ({
    readonly handler: (value: unknown, context: unknown) => unknown;
    readonly declaration: BudgetDeclaration;
  } | null)[];
  /** A container whose output is produced during Solve (read by an expression, or under such a container). */
  produced: boolean[];
  /** The virtual groups each member occurrence belongs to (empty for a non-member). */
  memberGroups: number[][];
  /** Prefix templates of a tuple array occurrence (null for a list or a non-array). */
  prefix: (Graph[] | null)[];
  /** The cross-region loop an occurrence of this graph belongs to (null when none). */
  xmember: (XLoop | null)[];
  /** The address of each position cell (`CELL`), null for every other occurrence. */
  position: (PositionAddress | null)[];
}
