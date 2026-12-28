import type {
  EdgeInput,
  GraphInput,
} from '../../../structures/contract/types/graphInput';
import type { ExpressionSite, FieldDraft } from '../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../structures/graph/types/graph';
import type { GateRegistry } from '../../../structures/graph/types/graphAdmission';
import type { RecursiveRead } from '../../../structures/graph/types/recursiveRead';
import type { GateCoordinate } from '../../../structures/graph/types/selection';
import type { Place } from '../utils/listPlacesBelow';

/** Admission of layouts that could not bind on the ordinary pass. */
export interface Admission {
  /** A nontrivial condition survived normalization. */
  readonly hasGate: boolean;
  /** At least one declaration contributes a handler. */
  readonly hasInjection: boolean;
  /** An authored holder can share its target with other addresses. */
  readonly hasReference: boolean;
  /** Fixed virtual groups and object/list routes can follow the source. */
  readonly allowsSourceLayouts: boolean;
  /** Back edges to expand on demand, present only for recursive layouts. */
  readonly recursiveProperties?: ReadonlySet<string>;
}

/** Interactions that cannot publish every child in a fixed finite reference layout. */
export interface SourceLimits {
  /** A non-leaf field supplies a fixed default. */
  hasContainerDefault?: boolean;
  /** An argument reads an undeclared key. */
  hasKeyRead?: boolean;
  /** One fixed reference combines several expressions of the same flag. */
  hasCombinedFlags?: boolean;
  /** A mixed container carries row lifetimes when it changes shape. */
  hasMixedRows?: boolean;
  /** A source-less group would publish an additional own value. */
  hasVirtualGroup?: boolean;
}

/** All units of one compileRoot call share these lookups. No compilation index reaches a mounted form. */
export interface ReadCompilation {
  /** Undefined when ordinary compilation needs no exceptions. */
  readonly admission?: Admission;
  /** Shared only by the units of a finite reference form with source layouts. */
  readonly sourceLimits?: SourceLimits;
  /** The root unit owns the graph used by absolute addresses. */
  readonly root: CompileUnit;
  /** One cell coordinate per declaring template and canonical address. */
  readonly cellsByAddress: Map<Graph, Map<string, number>>;
  /** Property groups interned before descent so a back edge can link to a graph still being built. */
  regionsByBinding?: Map<string, Graph>;
  /** listReadOrigins indexes all possible parents once at rule binding, when all template edges are complete. */
  parents?: ReadonlyMap<Graph, readonly Place[]>;
  /** Sibling formulas share their remaining climb and descent. Only the selected route tables survive binding. */
  routesByParent?: Map<Graph, Map<string, RecursiveRead['cellsByOrigin']>>;
}

/**
 * One graph being compiled from `GraphInput`: the form's graph or an item template, with the enclosing unit a read
 * leaves it through. Units are bound outermost first, so an enclosing unit's occurrence count is final when an
 * enclosed one reads through it.
 */
export interface CompileUnit {
  /** Whether this whole-root compilation admits direct gates. */
  readonly directGates: boolean;
  /** Compare contributions of different candidate edges. */
  readonly compareContributions: GraphInput['compareContributions'];
  /** Selected addresses and their candidate edges, indexed by first twin. */
  selectionCandidates?: Map<number, readonly EdgeInput[]>;
  /** Shared immutable absence for paths that climb above this form. */
  absentRead?: number;
  /** Decisions shared by gates with the same host and prerequisites in this graph. */
  boundGateIds?: Map<number, GateRegistry>;
  /** Aliased gate coordinates whose external indices need finalizing. */
  gateCoordinates?: GateCoordinate[];
  /** The unit is a repeated region or lies below one. */
  inRecursiveRegion?: boolean;
  /** Ordered candidate identity for a row that can be the target of a recursive item. */
  readonly itemKey?: string;
  /** True when an array below this template lists rows of the template itself. */
  isRecursive?: boolean;
  /** True for the fields below a recursive property. Coordinate 0 stands for the property and binds no rule. */
  readonly isPropertyRegion?: boolean;
  /** Whether a selection chooses the declarations of the property a region lies below. */
  readonly isBelowSelection?: boolean;
  /** The graph; its fields are occurrences 0..drafts.length-1 in layout preorder. */
  readonly graph: Graph;
  /** Field drafts by local occurrence. */
  readonly drafts: FieldDraft[];
  /** The enclosing unit; null for the form's graph. */
  readonly parent: CompileUnit | null;
  /** The array occurrence in the enclosing graph whose item or prefix template this unit is; -1 for the form. */
  readonly array: number;
  /** The rule of each bound formula, flag or gate, by local occurrence. */
  readonly sites: Map<number, ExpressionSite>;
  /** Read lists holding a placeholder `-(e + 2)` for the unit's own external `e`, rewritten to `count + e` once the unit's occurrences are all added. */
  readonly holders: number[][];

  /** Direct access to the root and its shared read indices, including from a repeated template. */
  readonly compilation: ReadCompilation;
}

/** Deferred array templates or a recursive property, with its complete ordered group of owners. */
export type PendingArray = readonly [
  unit: CompileUnit,
  id: number,
  edge: EdgeInput,
  owners?: readonly EdgeInput[],
  isPropertyRegion?: true,
];
