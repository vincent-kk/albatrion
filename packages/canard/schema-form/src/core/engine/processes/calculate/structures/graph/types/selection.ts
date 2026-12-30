import type { BudgetDeclaration } from '../../state/types/budgetParticipant';
import type { ContributionInput, EdgeInput, ExpressionInput, GateInput, Kind, ReadInput } from '../../contract/types/graphInput';
import type { RecentMap } from '../../../../../foundations/utils/cache/recentMap';
import type { SchemaSite } from '../../contract/types/calculator';
import type { PlaceOrder, RootStanding } from './relation';
import type { StaticFlags } from './staticFlags';

/** An attached condition and the polarity required by a contribution or a dependent condition. */
export interface GateCoordinate {
  /** The condition's coordinate in the reading template, including external coordinates. */
  occurrence: number;
  /** Whether admission requires a false decision. */
  readonly negated: boolean;
  /** Present on the `active` of a field around the target, which hides the field without giving away the names in it. */
  readonly isOfField?: true;
  /** Present on a condition that counts as passed while none is decided (`GateInput.isAssumed`). */
  readonly isAssumed?: true;
  /** Present where admission requires anything but the decision `negated` asks for (`GateInput.isRefused`). */
  readonly isRefused?: true;
}

/** A control bound at compilation time, with arguments in authored order. */
export interface BoundControl {
  /** Authored control identity and evaluator. */
  readonly expression: ExpressionInput;
  /** Authored coordinate carried by this candidate when selected. */
  readonly declaration: BudgetDeclaration;
  /** Argument coordinates in call order, independent of the selected watch. */
  readonly reads: number[];
}

/** A watch list bound at compilation time. */
export interface BoundWatch {
  /** The paths as written; one list for every template that declares them. */
  readonly paths: readonly ReadInput[];
  /** The coordinate each path leads to, in the same order. */
  readonly reads: number[];
}

/** The formula of a field and the paths that wake it besides its arguments. Each can come from another declaration. */
export interface BoundFormula {
  /** The formula, when one applies. */
  readonly derived?: BoundControl;
  /** The watch list, when one applies. */
  readonly watch?: BoundWatch;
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
  /** The bound watch list when the address has a formula. An empty list cancels an earlier watch. */
  readonly watch?: BoundWatch;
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
  /**
   * Present where contributions come from several declarations at the root of a template, and their order there is not that of
   * the list or one of them comes by a reference with a setting beside it: where each one stands.
   */
  readonly placeOrder?: {
    readonly standings: readonly RootStanding[];
    /** How the root declarations stand to each other. */
    readonly order: PlaceOrder;
  };
  /** Whether every declaration belongs to a branch a discriminator chooses. */
  readonly isBranchOnly: boolean;
  /** Kinds of the address's static shape. */
  readonly kinds: readonly Kind[];
  /** The latest selections, by the selected contributions in their orders (`AppliedContributions.key`). */
  readonly facts: RecentMap<string, SelectedFacts>;
  /** The latest decision tuples that reached a selection. */
  readonly keys: RecentMap<string, SelectedFacts>;
  /** Selection while no condition is decided. */
  readonly initial: SelectedFacts;
  /** Selection that first reads loaded data: the declarations under no condition but those around the address. */
  readonly loading: SelectedFacts;
  /** Give the latest facts of the selected contributions. Those of `initial` and `loading` are always the same object. */
  resolve(applied: AppliedContributions): SelectedFacts;
}

/** The contributions of an address that apply together. */
export interface AppliedContributions {
  /** Names them by position, with the orders they stand in. */
  readonly key: string;
  /** In the order they are written at the place. */
  readonly contributions: readonly SelectionContribution[];
  /** In the order in which their settings replace each other, where the place of a template tells it (`placeOrder`). */
  readonly settings?: readonly ContributionInput[];
}

/** Rule inputs computed from one canonical selection. */
export interface SelectedFacts extends SchemaSite, BoundFormula {
  /** Names the contributions in their orders (`AppliedContributions.key`). */
  readonly key: string;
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
  /** Whether the selected formula can write the field; a blank one cannot. */
  readonly isDerived: boolean;
  /** The contribution whose handler the field runs, when one of the selected has a handler. */
  readonly handler?: ContributionInput;
  /** Selected default, if any. */
  readonly default: unknown;
  /** The last `omitEmpty` setting the selected facets state; without one the position in the data decides. */
  readonly omitEmpty: boolean | undefined;
  /** The last `omitTrailingEmpty` setting the selected facets state. */
  readonly omitTrailingEmpty: boolean | undefined;
  /** Required names supplied by the selected facets. */
  readonly requiredNames: readonly string[];
}

/** One authored gate, bound at its resolved host. */
export interface BoundGate {
  /** Definition used for report location and condition type. */
  readonly input: GateInput;
  /** The local field at the gate's host. */
  readonly host: number;
  /** Coordinates that attach it. */
  readonly prerequisites: readonly GateCoordinate[];
}
