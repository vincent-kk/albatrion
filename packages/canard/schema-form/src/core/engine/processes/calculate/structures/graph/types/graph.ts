import type { InputCount } from '../../../../../foundations/utils/cache/inputMemo';
import type { BudgetDeclaration } from '../../state/types/budgetParticipant';
import type { FormReading } from '../../state/types/formReading';
import type { State } from '../../state/types/state';
import type { Writer } from '../../state/types/writer';
import type { GraphAdmission } from './graphAdmission';
import type { PositionAddress } from './positionAddress';
import type { BoundFormula, BoundGate, SelectionPlan } from './selection';

/** Static graph of one authored schema: one occurrence per field, flag, gate and read context key (root = 0). */
export interface Graph extends GraphAdmission<Graph> {
  /** The inputs of the form and of others with its blueprint so far, on the graph of the form alone (`InputMemo`). */
  inputs?: InputCount;
  /** Selection plans indexed by each field twin and the selector occurrence. */
  selections?: Map<number, SelectionPlan>;
  /** Conditions bound by authored identity and host. */
  boundGates?: Map<number, BoundGate>;
  /** Authored coordinates of formulas and conditions, for reports. A bound reader returns null while no authored rule applies. */
  equationDeclarations?: Map<
    number,
    (state: State, id: number) => BudgetDeclaration | null
  >;
  /** Source writer selected for the mounted root's reader declarations. */
  markSource?: (state: State, slot: number) => void;
  /** Names of dynamically selected flag occurrences. */
  flagNames?: Map<number, 'visible' | 'readOnly' | 'disabled'>;
  /** Queued formulas and presentation rules whose attachment a selection decides. */
  selectedRules?: Set<number>;
  /** Set on the template of array positions no declaration covers; such a position holds a value and is no field. */
  isUndeclared?: true;
  /**
   * Set on a template that comes back to itself through the places that use it. What stands in or below an instance of it can
   * grow without end, so its depth is bounded (`standsInRecursion`); the fields of any other are counted already.
   */
  repeats?: true;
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
  copyObject?: (
    | {
        /** The graph of the named children: the region of a recursive property, else this one. */
        readonly graph: Graph;
        readonly named: ReadonlyMap<string, number[]>;
        readonly order: readonly string[];
      }
    | undefined
  )[];
  /** Array input route for each coordinate, or -1 when no layout declares one. */
  copyArrayAt?: number[];
  /** Output placement selected by the declared layout at each coordinate. */
  placeChild?: ((
    state: FormReading,
    id: number,
    outputs?: readonly unknown[],
  ) => unknown)[];
  /** Source installation selected for each compiled storage layout. */
  installValue?: ((
    state: State,
    id: number,
    value: unknown,
    writer: Writer,
  ) => void)[];
  /** Acceptance reader for each compiled value field. */
  readAccepted?: ((
    state: FormReading,
    id: number,
    value: unknown,
  ) => unknown)[];
  /** Declared default of each occurrence (undefined when none). */
  defaults: unknown[];
  /** Derivation of each derived occurrence, from the values of its `reads` in their order to its result (null when not derived). */
  formula: (((facts: readonly unknown[]) => unknown) | null)[];
  /** The formula of each field whose declarations apply in one order, and the paths it watches. */
  formulaSites: (BoundFormula | undefined)[];
  /** Local indices each occurrence reads; an index at or above `count` stands for an external. */
  reads: number[][];
  /** Occurrences that read each occurrence. */
  readers: number[][];
  /** Argument readers selected for each compiled equation. */
  readConsumed?: ((
    state: FormReading,
    id: number,
    graph: Graph,
    local: number,
  ) => unknown[])[];
  /** Evaluation rule selected for each compiled equation. */
  evaluate?: ((
    state: State,
    id: number,
    consumed: unknown[],
    graph: Graph,
    local: number,
  ) => unknown)[];
  /** Local order in which conditions and selections are decided; -1 for every other occurrence. */
  rank: number[];
  /** The flags with an expression of each field no selection chooses for, by field; absent where the template has none. */
  fixedFlags?: Map<number, readonly number[]>;
  /** Visible flag of each field (-1 when none). */
  flagOf: number[];
  /** Owner field of each visible flag (-1 otherwise). */
  owner: number[];
  /** Gate that shows a field: its sole declaration's `controls.active`, or the conjunction of every applied one (-1 when none). */
  ownGate: number[];
  /**
   * Coordinates where two instances of the template can show different layouts. Rows of a template without one are not compared when they
   * move, which saves 63 comparisons where a row goes to the front of 64, and 255 for 256.
   */
  layoutChoices?: number[];
  /** Fields whose liveness a gate decides directly. */
  gated: number[][];
  /** [context key, occurrence] pairs of the context keys some expression reads. */
  contextSlots: [string, number][];
  /** On the form root, the gap between the decision ranks of consecutive instance depths. */
  stride: number;
  /** Item template of each array occurrence (null otherwise). */
  template: (Graph | null)[];
  /** Enclosing-graph ids this template reads; local index count + e stands for externals[e]. */
  externals: number[];
  /** Occurrences declared earlier at the same address with another node type; null when none. */
  twinsBefore: (number[] | null)[];
  /** Occurrences declared later at the same address with another node type; null when none. */
  twinsAfter: (number[] | null)[];
  /** Member names of a virtual group occurrence (null for other kinds). */
  members: (string[] | null)[];
  /** Virtual groups declared by each object occurrence. */
  groups: number[][];
  /** Accepted kinds of each value field as `K_*` bits, 0 for a branch container. */
  accept: number[];
  /** Node type (`NT_*`) of each field. */
  ntype: number[];
  /**
   * A container whose output some expression can read, or one under such a container. Whether an instance is read, and its
   * output kept while the form settles, is asked of its readers (`isOutputRead`). For any other container that question is saved: 1,221
   * times when 64 rows open that nothing reads, and 4,869 times for 256.
   */
  produced: boolean[];
  /** The virtual groups each member occurrence belongs to (empty for a non-member). */
  memberGroups: number[][];
  /** Prefix templates of a tuple array occurrence (null for a list or a non-array). */
  prefix: (Graph[] | null)[];
  /** The address of each position cell (`CELL`), null for every other occurrence. */
  position: (PositionAddress | null)[];
}
