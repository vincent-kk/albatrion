import type {
  EdgeInput,
  GateInput,
  GraphInput,
} from '../../../structures/contract/types/graphInput';
import type { ExpressionSite, FieldDraft } from '../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../structures/graph/types/graph';
import type { GateCoordinate } from '../../../structures/graph/types/selection';
import type { OrderQuestion, TemplatePlace } from './templatePlace';
import type { RecursiveRead } from '../../../structures/graph/types/recursiveRead';
import type { Place } from '../utils/listPlacesBelow';

/** What the declarations of the whole form ask of the compiler, read before it compiles. */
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

/** The ways a condition is needed: each time a declaration needs it below other conditions. */
export interface GateWays {
  /** The condition as the first declaration states it. */
  readonly input: GateInput;
  /** The field it reads. */
  readonly host: number;
  /** What its rule reads; gains what it waits for. */
  readonly consumed: number[];
  /** The bound forms of the condition met so far. */
  readonly known: Set<GateInput>;
  /** The conditions that lead to it on each way, by what they are. */
  readonly lists: Map<string, readonly GateCoordinate[]>;
}

/** All units of one compileRoot call share these lookups. No compilation index reaches a mounted form. */
export interface ReadCompilation {
  /** The facts of the whole form. */
  readonly admission: Admission;
  /** The root unit owns the graph used by absolute addresses. */
  readonly root: CompileUnit;
  /** One cell coordinate per declaring template and canonical address. */
  readonly cellsByAddress: Map<Graph, Map<string, number>>;
  /** Templates by what they ask their place (`BoundTemplate.key`), entered before descent so that a back edge finds them. */
  readonly templates: Map<string, CompileUnit>;
  /** Expresses the rank of a declaration one step further out (`GraphInput.placeRank`). */
  readonly placeRank: GraphInput['placeRank'];
  /** Reads the rank of a declaration in its own template (`GraphInput.readRank`). */
  readonly readRank: GraphInput['readRank'];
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
  /** The occurrence that decides each condition of this graph, by the slot of its host and its name. */
  boundGateIds?: Map<number, Map<string, number>>;
  /** The ways to each condition that still waits for its prerequisites, by its occurrence. */
  gateWays?: Map<number, GateWays>;
  /** The edges of the root of the template, in the order of the edges every place offers for it. */
  readonly owners?: readonly EdgeInput[];
  /** The ranks of the declarations at the root of the template, by their index in what it asks its place. */
  readonly rootRanks?: readonly (readonly number[])[];
  /** The pairs of those declarations whose order the place decides. */
  readonly orderQuestions?: readonly OrderQuestion[];
  /** Local occurrences that hold the answers of the place, by question. */
  answerGates?: number[];
  /** The places in this unit that use a template. */
  places?: TemplatePlace[];
  /** Occurrences that combine several conditions into one answer, by what they combine. */
  answersByConditions?: Map<string, number>;
  /** The units that use the template beside its parent. */
  users?: CompileUnit[];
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
