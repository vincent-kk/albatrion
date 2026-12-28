import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type { SchemaSite } from '../../contract/types/calculator';
import type { HandlerOrder } from '../../contract/types/handlerOrder';
import type { InjectionRule } from '../../state/types/injectionState';
import type { RecursiveRead } from './recursiveRead';
import type { KeyAddress } from './keyAddress';
import type { GateCoordinate } from './selection';

/**
 * The authored condition followed outwards through its prerequisites.
 * Distances start at the condition consuming each prerequisite.
 */
export type GateChain = readonly [
  path: string,
  kind: string,
  distance: number,
  prerequisites: readonly (readonly [negated: boolean, chain: GateChain])[],
];

/** Decisions at one slot, by the number of the condition (`readGateNumber`). */
export type GateRegistry = Map<number, { readonly local: number; readonly chain: GateChain }>;

/** A condition reached from a mounted field in another instance. */
export interface GateBinding {
  /** The local field from which this read climbs. */
  readonly field: number;
  /** Parent steps before the first possible host. */
  readonly climbSteps: number;
  /** Identity at that host, including its prerequisite chain. */
  readonly site: GateChain;
}

/** What a place tells a template it uses about one question. */
export interface PlaceAnswer {
  /** The occurrence in the enclosing graph whose decision is true exactly while the answer is yes. */
  readonly occurrence: number;
  /**
   * The conditions behind it. The answer is yes while every condition of one list holds. With `order`, the conditions of
   * each way instead.
   */
  readonly conditionLists: readonly (readonly GateCoordinate[])[];
  /** Present when the question is whether the first of two declarations comes last. */
  readonly order?: PlaceOrder & { readonly ways: readonly OrderedWay[] };
}

/** A way of one of two declarations whose order a place decides. */
export interface OrderedWay {
  /** The root declaration of the enclosing template the way comes from; -1 where no place decides the order of those. */
  readonly root: number;
  /** Its position among all ways, by rank. */
  readonly position: number;
  /** Whether it is a way of the first of the two. */
  readonly isLeft: boolean;
}

/** What the place of a template decides about the order of the declarations at its root. */
export interface PlaceOrder {
  readonly pairs: readonly OrderPair[];
}

/** Two root declarations of a template whose order its place decides. */
export interface OrderPair {
  /** Index of the first one. */
  readonly left: number;
  /** Index of the second one. */
  readonly right: number;
  /** Holds while the first one comes last. */
  readonly gate: GateCoordinate;
}

/** What the ranks at the root of a template become at one place. */
export interface PlacedRanks {
  /** The rank of each root declaration in the template. */
  readonly template: BoundRanks['template'];
  /** The ways each of them has to the place, with the rank it has that way. The last one that applies counts. */
  readonly ways: readonly (readonly PlacedWay[])[];
  /** The order of two ways where the place of the enclosing template decides it. */
  readonly pairs: readonly OrderPair[];
}

/** One way of a root declaration to a place. */
export interface PlacedWay extends Omit<OrderedWay, 'isLeft'> {
  readonly rank: readonly number[];
  /** Conditions of the enclosing template that all hold while the declaration applies this way. */
  readonly conditions: readonly GateCoordinate[];
}

/** Whole-root admission facts and rules selected in one compiled template. */
export interface GraphAdmission<T> {
  /** On-demand expansions of property shells, by their local binding. */
  propertyRegions?: Map<number, T>;
  /** Root coordinates of reads whose bindings do not follow the lexical enclosing template. */
  rootExternals?: Map<number, number>;
  /** Arguments whose supplier is bound through each actual occurrence path. */
  recursiveReads?: Map<number, RecursiveRead>;
  /** On the root: some template of the form has such an argument, so the readers of a list follow its rows. */
  hasRecursiveReads?: true;
  /** Direct and selected decisions by host slot and authored identity. */
  siteGates?: Map<number, GateRegistry>;
  /** External coordinates whose decision belongs to an actual ancestor. */
  gateBindings?: Map<number, GateBinding>;
  /** The occurrences that hold an answer of the place, each with the index of its question. */
  answers?: Map<number, number>;
  /**
   * What this graph answers to the templates it uses: by the coordinate of the list or the recursive property, then by tuple
   * position, with the repeated item after the last one.
   */
  answersAt?: Map<number, (readonly PlaceAnswer[])[]>;
  /** Whether a declared reaction observes a composed container. */
  hasContainerInjections?: boolean;
  /** Whether an installed source can open, close or switch a container route. */
  hasSourceDependentLayout?: boolean;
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
  /**
   * Coordinates with handlers at or below their declared layout. Absent where no list of the form leaves its empty end out,
   * because then only a change of its own value reaches a handler.
   */
  injectionReach?: Set<number>;
  /** The root's authored layout contains a recursive template link. */
  hasRecursiveLayout?: boolean;
  /** Schema facts for every graph in a root admitted for fixed-route injections. */
  injectionFacts?: ReadonlyMap<
    T,
    readonly Pick<SchemaSite, 'edge' | 'selections' | 'kinds'>[]
  >;
  /**
   * The template stands at several places or a declaration reaches its root in several ways, so the ranks of its handlers
   * start at its own root and the place in effect completes them.
   */
  isRankedByPlace?: true;
  /** On the root: some template of the form is ranked by its place. */
  hasPlacedRanks?: true;
  /**
   * What those ranks become at each place in this graph: by the coordinate of the array or of the property that opens a
   * region, then by tuple position, with the repeated item after the last one.
   */
  placedRanks?: Map<number, PlacedRanks[]>;
  /** Handler declarations by template-local occurrence, in increasing precedence. */
  injectionRules?: Map<number, InjectionRule[]>;
  /** The order in which handlers are asked below each object that several declarations give names; the layout has another. */
  handlerOrder?: Map<number, HandlerOrder>;
  /** The contract compiler admits direct conditional fields. */
  contractGates?: boolean;
  /** Ancestor field coordinates whose own gates must pass before a direct gate evaluates. */
  gatePrerequisites?: Map<number, number[]>;
  /** Whether some object or array of the form states a default, which its fields then inherit. */
  hasContainerDefaults?: boolean;
}
