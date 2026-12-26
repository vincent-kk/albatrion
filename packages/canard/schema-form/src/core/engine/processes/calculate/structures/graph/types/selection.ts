import type { BudgetDeclaration } from '../../state/types/budgetParticipant';
import type { ContributionInput, EdgeInput, ExpressionInput, GateInput, Kind } from '../../contract/types/graphInput';
import type { SchemaSite } from '../../contract/types/calculator';
import type { StaticFlags } from './staticFlags';

/** An attached condition and the polarity required by a contribution or a dependent condition. */
export interface GateCoordinate {
  /** The condition's coordinate in the reading template, including external coordinates. */
  occurrence: number;
  /** Whether admission requires a false decision. */
  readonly negated: boolean;
  /** Present on the `active` of a field around the target, which hides the field without giving away the names in it. */
  readonly isOfField?: true;
}

/** A control bound at compilation time, with arguments in authored order. */
export interface BoundControl {
  /** Authored control identity and evaluator. */
  readonly expression: ExpressionInput;
  /** Authored coordinate carried by this candidate when selected. */
  readonly declaration: BudgetDeclaration;
  /** The coordinates the control reads in its template: its arguments, then the watched paths of the address. */
  readonly reads: number[];
}

/** A condition that shows or hides the whole field while its contribution applies. */
export interface FieldCondition {
  /** The decision every showing of the field needs. */
  readonly gate: GateCoordinate;
  /** Decisions of the declaration that authored a `controls.fields` entry; the condition counts only while they hold. */
  readonly appliesWhen: readonly GateCoordinate[];
}

/** One contribution to an address's selection, with its carrying candidate. */
export interface SelectionContribution {
  /** The candidate through which the contribution supplies admission or facets. */
  readonly edge: EdgeInput;
  /** The authored contribution. */
  readonly input: ContributionInput;
  /** Decisions that apply the contribution when all hold. */
  readonly guards: readonly GateCoordinate[];
  /** The `active` conditions the contribution states for the field; they decide its liveness, not the selection. */
  readonly conditions: readonly FieldCondition[];
  /** The contribution's derived expression when present. */
  readonly derived?: BoundControl;
  /** Every flag occurrence this contribution states. */
  readonly flags: readonly number[];
}

/** Static description and canonical facts of one address. */
export interface SelectionPlan {
  /** Graph occurrence for the address's group of selected facts. */
  readonly occurrence: number;
  /** One graph occurrence per possible node type at the address. */
  readonly twins: readonly number[];
  /** Candidate edges in admission order. */
  readonly candidates: readonly EdgeInput[];
  /** All contributions to the address, ordered by author position. */
  readonly contributions: readonly SelectionContribution[];
  /** Whether every declaration belongs to a branch a discriminator chooses. */
  readonly isBranchOnly: boolean;
  /** Kinds of the address's static shape. */
  readonly kinds: readonly Kind[];
  /** Whether the selection may change admission or owner type. */
  readonly affectsLiveness: boolean;
  /** Whether the selection may change the address's produced value. */
  readonly affectsOutput: boolean;
  /** Address-local interning by the selected contributions in total order. */
  readonly facts: Map<string, SelectedFacts>;
  /** Interned decision tuples that have already reached a selection. */
  readonly keys: Map<string, SelectedFacts>;
  /** Selection while no condition is decided. */
  readonly initial: SelectedFacts;
  /** Selection that first reads loaded data: the declarations under no condition but those around the address. */
  readonly loading: SelectedFacts;
  /** Intern the selected contributions to the address. */
  resolve(key: string, selected: readonly SelectionContribution[]): SelectedFacts;
}

/** Rule inputs computed from one canonical selection. */
export interface SelectedFacts extends SchemaSite {
  /** The selected row's graph occurrence, or -1 when no declaration admits it. */
  readonly field: number;
  /** Bit set of the accepted kinds. */
  readonly accept: number;
  /** The empty container (`OBJECT` or `ARRAY`) an item inserted without a value starts as, when its kinds allow only that one. */
  readonly emptyStart: number | undefined;
  /** Joined static flags. */
  readonly flags: StaticFlags;
  /** Occurrences of all the selected flag expressions. */
  readonly flagCells: readonly number[];
  /** Selected derived expression, when present. */
  readonly derived?: BoundControl;
  /** Selected default, if any. */
  readonly default: unknown;
  /** The last `omitEmpty` setting the selected facets state; without one the position in the data decides. */
  readonly omitEmpty: boolean | undefined;
  /** The last `omitTrailingEmpty` setting the selected facets state. */
  readonly omitTrailingEmpty: boolean | undefined;
  /** Required names supplied by the selected facets. */
  readonly requiredNames: readonly string[];
}

/** One authored gate, bound at its resolved host and optional raw target. */
export interface BoundGate {
  /** Definition used for report location and condition type. */
  readonly input: GateInput;
  /** The local field at the gate's host. */
  readonly host: number;
  /** The local field supplying a raw read, or -1 for solved reads only. */
  readonly rawTarget: number;
  /** Candidate layouts used by a whole-host type guard to filter the raw view. */
  readonly storedHost?: readonly EdgeInput[];
  /** Reads in the condition's authored call order. */
  readonly reads: number[];
  /** Coordinates that attach it. */
  readonly prerequisites: readonly GateCoordinate[];
}
