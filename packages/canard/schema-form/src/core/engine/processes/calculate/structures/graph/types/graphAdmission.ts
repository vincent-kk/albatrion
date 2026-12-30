import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type { AbsentRows, SchemaSite } from '../../contract/types/calculator';
import type { ContributionInput } from '../../contract/types/graphInput';
import type { HandlerOrder } from '../../contract/types/handlerOrder';
import type { InjectionRule } from '../../state/types/injectionState';
import type { RecursiveRead } from './recursiveRead';
import type { KeyAddress } from './keyAddress';
import type { PlacedStanding, PlaceOrder, RootStanding } from './relation';
import type { GateCoordinate } from './selection';

/** What a place tells a template it uses about one question. */
export interface PlaceAnswer {
  /** The occurrence in the enclosing graph whose decision is true exactly while the answer is yes. */
  readonly occurrence: number;
  /**
   * The conditions behind it. The answer is yes while every condition of one list holds. With `order`, the conditions of
   * each way instead.
   */
  readonly conditionLists: readonly (readonly GateCoordinate[])[];
  /** Present when the answer is yes only while two of the lists hold. */
  readonly needsTwo?: true;
  /** Present when the place is asked where a declaration stands. The answer is that and no yes or no (`PlacedStanding`). */
  readonly standing?: StandingSelector;
}

/**
 * Tells where a declaration stands at a place, by which of its ways apply (`PlaceAnswer.conditionLists`) and by what reads the
 * standings around. It gives one object for one way below one standing.
 */
export type StandingSelector = (
  isOpen: (way: number) => boolean,
  read: (occurrence: number) => PlacedStanding | undefined,
) => PlacedStanding;

/** A way of a declaration at the root of a template. */
export interface OrderedWay {
  /** Where it stands in the enclosing template, among all ways. */
  readonly standing: RootStanding;
  /** Present on a way of a declaration that stands at its first way that applies, not at its last one (`RootSite`). */
  readonly standsFirst?: true;
}

/** The ways of a declaration whose standing a place tells. */
export interface PlacedWays {
  /** One for each list of conditions. */
  readonly ways: readonly OrderedWay[];
  /** How the root declarations they extend stand to each other. */
  readonly order: PlaceOrder;
  /** Whether the declarations it is compared with extend several ones, so that its standing holds where its own one stands. */
  readonly hasSeveralRoots: boolean;
}

/** A way to a place that is open under conditions. */
export interface ConditionalWay extends OrderedWay {
  /** Conditions of the enclosing template that all hold while the declaration applies this way. */
  readonly conditions: readonly GateCoordinate[];
}

/** The ways that declarations at the root of a template have to one place. */
export interface PlaceWays<Way extends ConditionalWay> {
  /** By declaration. One of its ways that apply counts (`pickWay`). */
  readonly ways: readonly (readonly Way[])[];
  /** How the root declarations of the enclosing template stand to each other. */
  readonly order: PlaceOrder;
}

/** What the ranks at the root of a template become at one place, for each root declaration and way. */
export interface PlacedRanks extends PlaceWays<PlacedWay> {
  /** The rank of each root declaration in the template. */
  readonly template: BoundRanks['template'];
}

/** One way of a root declaration to a place, with the rank the declaration has that way. */
export interface PlacedWay extends ConditionalWay {
  readonly rank: readonly number[];
  /** The root declaration it extends in the next template outwards whose ranks depend on the place, by index; -1 for none. */
  readonly placedRoot: number;
}

/** One way of a root declaration to a place, with what it brings there. */
export interface DeclaredWay extends ConditionalWay {
  /** The declaration and everything it refers to. */
  readonly contributions: readonly ContributionInput[];
}

/** What admission binds for one compiled template. `injectionFacts` alone stands on the graph of the form. */
export interface GraphAdmission<T> {
  /** On-demand expansions of property shells, by their local binding. */
  propertyRegions?: Map<number, T>;
  /** Root coordinates of reads whose bindings do not follow the lexical enclosing template. */
  rootExternals?: Map<number, number>;
  /** Arguments whose supplier is bound through each actual occurrence path. */
  recursiveReads?: Map<number, RecursiveRead>;
  /** Reads that follow an answer of the place to the occurrence that decides it, by external, each with its question. */
  answerReads?: Map<number, number>;
  /** The occurrences that hold an answer of the place, each with the index of its question. */
  answers?: Map<number, number>;
  /**
   * The joined conditions, by occurrence, with those they join. A reading that does not take the decisions in effect asks what
   * is behind them.
   */
  joinedGates?: Map<number, readonly (readonly GateCoordinate[])[]>;
  /** The occurrences that decide where a declaration stands at a place of this graph (`PlacedStanding`). */
  standings?: Set<number>;
  /**
   * What this graph answers to the templates it uses: by the coordinate of the list or the recursive property, then by tuple
   * position, with the repeated item after the last one.
   */
  answersAt?: Map<number, (readonly PlaceAnswer[])[]>;
  /**
   * What each list shows of the rows that are not there yet, by the coordinate of the list: the facts where no condition can
   * change them, else the occurrence that holds them (`ABSENT_ROWS`).
   */
  absentRows?: Map<number, AbsentRows | number>;
  /**
   * The declarations that reach the root of a template in several ways, by place as in `answersAt`. A report asks which way
   * applies; a place without such a declaration has no entry.
   */
  severalWays?: Map<number, PlaceWays<DeclaredWay>[]>;
  /**
   * A handler of this graph, or of one around a place that uses it, observes a whole object or list. It only saves the way
   * up to such a handler.
   */
  hasHandlerAround?: true;
  /** Containers whose source decides which children show: one that can hold null, or both an object and a list (`isMixed`). */
  sourceRoutes?: Map<number, { readonly isMixed: boolean }>;
  /** The address each `KEY` occurrence reads. */
  keyAddresses?: Map<number, KeyAddress>;
  /** The `KEY` occurrences below each holder, by the coordinate of its first layout and by the first name they read. */
  keysBelow?: Map<number, Map<string, number[]>>;
  /** The empty container (`OBJECT` or `ARRAY`) an item of this template starts as when it is inserted without a value. */
  emptyStart?: number;
  /** The `omitEmpty` setting stated for a coordinate; one without an entry follows its position in the data. */
  omitEmpty?: Map<number, boolean>;
  /** Coordinates whose output, when it is an array, loses the empty positions at its end. */
  omitTrailingEmpty?: Set<number>;
  /** Lists that can leave out their empty end and have a handler on a row: what the end hides or shows wakes it. */
  hidingLists?: Set<number>;
  /** The declarations of every field, for the handlers that read their schemas. Present in a form with a handler (`hasHandlers`). */
  injectionFacts?: ReadonlyMap<
    T,
    readonly Pick<SchemaSite, 'edge' | 'selections' | 'kinds'>[]
  >;
  /**
   * The template stands at several places or a declaration reaches its root in several ways, so the ranks of its handlers
   * start at its own root and the place in effect completes them.
   */
  isRankedByPlace?: true;
  /**
   * What those ranks become at each place in this graph: by the coordinate of the array or of the property that opens a
   * region, then by tuple position, with the repeated item after the last one.
   */
  placedRanks?: Map<number, PlacedRanks[]>;
  /** Handler declarations by template-local occurrence: the one of the field, or those a selection chooses from. */
  injectionRules?: Map<number, InjectionRule[]>;
  /**
   * The order in which handlers are asked below each object that several declarations give names; the layout has another. A
   * recursive property has its order here, in the graph that holds it, and not in the region it opens.
   */
  handlerOrder?: Map<number, HandlerOrder>;
  /** Decisions that must be yes before a direct gate evaluates: gates of fields around it, and answers of the place. */
  gatePrerequisites?: Map<number, number[]>;
  /**
   * An object or list of this graph, or of one around a place that uses it, states a default, which the fields below
   * inherit. It only saves the way up to such a default.
   */
  hasDefaultAround?: true;
}
