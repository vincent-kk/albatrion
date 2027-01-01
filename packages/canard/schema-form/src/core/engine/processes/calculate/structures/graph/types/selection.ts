import type {
  ContainerKind,
  OpenAlternative,
} from '../../../../../structures/blueprint';
import type { BudgetDeclaration } from '../../state/types/budgetParticipant';
import type { ContributionInput, EdgeInput, ExpressionInput, GateInput, ReadInput } from '../../contract/types/graphInput';
import type { InputMemo } from '../../../../../foundations/types/inputMemo';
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

/** One way to a contribution of an address. */
export interface WalkWay {
  /** Position of the contribution that holds it as a piece or refers to it; absent for a declaration of the address itself. */
  readonly from?: number;
  /** Its place in that contribution; absent for the target of a reference. */
  readonly place?: readonly [keyword: number, index: number];
  /** Where a declaration of the address itself stands this way. */
  readonly standing?: RootStanding;
  /** The conditions this way has beside those of the contribution it comes from. */
  readonly guards: readonly GateCoordinate[];
}

/** What tells the order of the contributions of an address. */
export interface SlotWalk {
  /** The ways to each contribution. */
  readonly ways: readonly (readonly WalkWay[])[];
  /**
   * The positions of each declaration that candidates of several kinds hold, by the first of them, which stands for it in the ways.
   * A candidate lacks what states no kind of it, so by itself it would not know what brought the declaration.
   */
  readonly copies?: ReadonlyMap<number, readonly number[]>;
  /**
   * For each of these positions, by way, the position at which its candidate has what brings the declaration; undefined for a
   * candidate that lacks it. A candidate counts a declaration only where an open way to it lies in the candidate.
   */
  readonly holders?: ReadonlyMap<number, readonly (number | undefined)[]>;
  /**
   * How many of them are contributions. What stands behind these supplies nothing and only leads to others: a branch that a leaf
   * leaves to the validator.
   */
  readonly count: number;
  /** What each of them says about types as an open alternative, where a condition chooses pieces in it. */
  readonly opens: readonly (OpenAlternative | undefined)[];
  /** The positions of those that say nothing but `$ref` (`WalkGraph.isBareReference`). */
  readonly bare: ReadonlySet<number>;
  /**
   * What some of them ask before they let anything in them give children, by position; undefined for one that never does. Present
   * on a walk of `givingWalks` alone. One that does not let them takes no part in that walk, and neither does what comes by it only.
   */
  readonly askedGates?: ReadonlyMap<number, readonly GateCoordinate[] | undefined>;
  /**
   * The walks for those who ask which ways give children of a container, and not which give settings. Present where these are not
   * the same ways.
   */
  readonly givingWalks?: Readonly<Partial<Record<ContainerKind, SlotWalk>>>;
  /** How the declarations around stand to each other. */
  readonly order: PlaceOrder;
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
  /** Present where the order of the contributions follows from the ways that are open to them (`walkSlot`). */
  readonly walk?: SlotWalk;
  /** Whether every declaration belongs to a branch a discriminator chooses. */
  readonly isBranchOnly: boolean;
  /** The selections used lately, by the selected contributions in their orders (`AppliedContributions.key`). */
  readonly facts: InputMemo<SelectedFacts>;
  /** The decisions that led to them lately. */
  readonly keys: InputMemo<SelectedFacts>;
  /** Selection while no condition is decided. */
  readonly initial: SelectedFacts;
  /** Selection that first reads loaded data: the declarations under no condition but those around the address. */
  readonly loading: SelectedFacts;
  /** Give the facts of the selected contributions. Those of `initial` and `loading` are always the same object. */
  resolve(applied: AppliedContributions): SelectedFacts;
}

/** The contributions of an address that apply together. */
export interface AppliedContributions {
  /** Names them by position, with the orders they stand in. */
  readonly key: string;
  /** In the order they are written at the place. */
  readonly contributions: readonly SelectionContribution[];
  /** In the order in which their settings replace each other, where the open ways tell it (`SelectionPlan.walk`). */
  readonly settings?: readonly ContributionInput[];
  /**
   * The same contributions as they are written, each at its last open way. A keyword that several state and that is not joined, such as
   * `$ref` or `items`, is that of the last one, and the shown `allOf` lists their pieces in this order.
   */
  readonly written?: readonly ContributionInput[];
  /** Present when more than one way to a shape among them is open, so that none is the only one. */
  readonly hasSeveralShapes?: true;
  /** Those whose candidate lacks the first open way to the declaration (`WalkedSlot.later`), where there are some. */
  readonly later?: ReadonlySet<SelectionContribution>;
  /** The open alternatives around a piece by its open ways, for each piece whose ways differ in them. */
  readonly within?: ReadonlyMap<ContributionInput, NonNullable<ContributionInput['within']>>;
  /**
   * In the order in which their types narrow the field: each at its first open way outside of every open alternative. Present where one
   * comes inside and outside of one at once.
   */
  readonly types?: readonly ContributionInput[];
}

/** One selection with the field that a value of each kind takes. */
export interface ValueLayouts {
  /** For a list. */
  readonly rows: SelectedFacts;
  /** For an object, and for none: an input of a name is there before it has a value. */
  readonly names: SelectedFacts;
  /** For every other value, null among them, which has no children: the layout of the node that stands for the address. */
  readonly rest: SelectedFacts;
}

/** Rule inputs computed from one canonical selection. */
export interface SelectedFacts extends SchemaSite, BoundFormula {
  /** Names the contributions in their orders (`AppliedContributions.key`). */
  readonly key: string;
  /** The selected row's graph occurrence, or -1 when no declaration admits it. */
  readonly field: number;
  /** The selection as each kind of value lays it out, where the value decides that (`layOutByValue`); they all share this record. */
  readonly byValue?: ValueLayouts;
  /** Present where a list is one of those values (`Reading.canTakeRows`). */
  readonly canTakeRows?: true;
  /** One input edits the value whole, also an object or a list (`isEditedWhole`). */
  readonly isEditedWhole?: true;
  /** Bit set of the accepted kinds; empty while the types that apply share no value. */
  readonly accept: number;
  /** Bit set of the kinds that choose the node: the accepted ones, or those that the types which stay in a conflict leave (`placeSelection`). */
  readonly placeKinds: number;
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
