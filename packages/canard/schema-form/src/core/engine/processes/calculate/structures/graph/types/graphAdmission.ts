import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type { SchemaSite } from '../../contract/types/calculator';
import type { HandlerOrder } from '../../contract/types/handlerOrder';
import type { InjectionRule } from '../../state/types/injectionState';
import type { RecursiveRead } from './recursiveRead';
import type { KeyAddress } from './keyAddress';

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

/** Decisions at one slot, keyed by the complete chain for sharing and forwarding. */
export type GateRegistry = Map<string, { readonly local: number; readonly chain: GateChain }>;

/** A condition reached from a mounted field in another instance. */
export interface GateBinding {
  /** The local field from which this read climbs. */
  readonly field: number;
  /** Parent steps before the first possible host. */
  readonly climbSteps: number;
  /** Identity at that host, including its prerequisite chain. */
  readonly site: GateChain;
}

/** Whole-root admission facts and rules selected in one compiled template. */
export interface GraphAdmission<T> {
  /** On-demand expansions of property shells, by their local binding. */
  propertyRegions?: Map<number, T>;
  /** Root coordinates of reads whose bindings do not follow the lexical enclosing template. */
  rootExternals?: Map<number, number>;
  /** Arguments whose supplier is bound through each actual occurrence path. */
  recursiveReads?: Map<number, RecursiveRead>;
  /** Direct and selected decisions by host slot and authored identity. */
  siteGates?: Map<number, GateRegistry>;
  /** External coordinates whose decision belongs to an actual ancestor. */
  gateBindings?: Map<number, GateBinding>;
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
  /** The template stands at several places, so the ranks of its handlers start at its own root. */
  hasSeveralPlaces?: true;
  /**
   * What those ranks become at each place in this graph: by the coordinate of the array or of the property that opens a
   * region, then by tuple position, with the repeated item after the last one.
   */
  placedRanks?: Map<number, BoundRanks[]>;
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
