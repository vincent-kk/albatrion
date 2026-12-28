import type {
  EdgeInput,
  GraphInput,
} from '../../../structures/contract/types/graphInput';
import type { ExpressionSite, FieldDraft } from '../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../structures/graph/types/graph';
import type { GateCoordinate } from '../../../structures/graph/types/selection';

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
  /** Conditions already bound in this graph, by authored id. */
  boundGateIds?: Map<string, number>;
  /** Aliased gate coordinates whose external indices need finalizing. */
  gateCoordinates?: GateCoordinate[];
  /** Whether this pass admits the fixed-route injection class. */
  readonly fixedInjections?: boolean;
  /** Whether this whole-root pass admits ungated reference bindings. */
  readonly ungatedReferences?: boolean;
  /** The reference lane's authored property back edges. */
  readonly recursiveProperties?: ReadonlySet<string>;
  /** True when an array below this template lists rows of the template itself. */
  isRecursive?: boolean;
  /** True when this unit expands one previously bound property. */
  readonly isPropertyRegion?: boolean;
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
  /** The root unit indexes cells by declaring graph and address so different routes to one list share its cell. */
  readonly cells: Map<Graph, Map<string, number>>;

  /**
   * Filled once on the root by listReadOrigins at rule binding, after all template edges are complete.
   * Each template can have several parents. This reverse index stays in the compiler, never in a mounted graph.
   */
  parents?: ReadonlyMap<Graph, readonly (readonly [Graph, number])[]>;
}

/** An array field compiled in a unit whose item and prefix templates are compiled after it. */
export type PendingArray = readonly [
  unit: CompileUnit,
  id: number,
  edge: EdgeInput,
  layout?: readonly EdgeInput[] | true,
];
