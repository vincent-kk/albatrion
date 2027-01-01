import type { InputCount } from '../../../../../foundations/types/inputMemo';
import type {
  ContributionInput,
  EdgeInput,
  GateInput,
  GraphInput,
} from '../../../structures/contract/types/graphInput';
import type {
  ExpressionSite,
  FieldDraft,
} from '../../../structures/graph/types/compiledGraph';
import type { ContainerKind } from '../../../../../structures/blueprint';
import type { Standing } from '../../../../../foundations/utils/ranks/standing';
import type { Graph } from '../../../structures/graph/types/graph';
import type { RootSurroundings, WalkedAround } from '../../../structures/graph/types/graphAdmission';
import type { PlaceOrder } from '../../../structures/graph/types/relation';
import type { RecursiveRead } from '../../../structures/graph/types/recursiveRead';
import type { GateCoordinate, SlotWalk } from '../../../structures/graph/types/selection';
import type { StandingReader } from '../../../structures/state/utils/selections/placeStanding';
import type { Place } from '../utils/listPlacesBelow';
import type { TemplatePlace, UnitOrder } from './templatePlace';

/** The order of a unit while declarations are added to it. */
type MutableOrder = {
  readonly [Key in keyof UnitOrder]: UnitOrder[Key][number][];
};

/** What the compiler has to know of the declarations before it compiles the first. */
export interface Admission {
  /**
   * Whether the form has no condition, and a handler or a reference. Only then may a virtual group stand in it. Beside a condition none is
   * built yet, and it is refused by its name. Step 03 opens them in every form and removes the question; no other rule may ask it.
   */
  readonly canHoldVirtualGroups: boolean;
  /** The authored properties on a cycle. Each is asked for by name, since it has to be known before it is expanded. */
  readonly recursiveProperties: ReadonlySet<string>;
  /**
   * Addresses of the declarations that bring a branch of an `oneOf` or `anyOf` nothing chooses, themselves or in a field
   * below. How often one of them applies shows in the settings.
   */
  readonly alternativeBearers: ReadonlySet<string>;
}

/** The ways a condition is needed: each time a declaration needs it below other conditions. */
export interface GateWays {
  /** The condition as the first declaration states it. */
  readonly input: GateInput;
  /** The field it reads. */
  readonly host: number;
  /** What its rule reads; gains what it waits for. */
  readonly consumedOccurrences: number[];
  /** The bound forms of the condition met so far, with what decides each. */
  readonly known: Map<GateInput, DecidedGate>;
  /** The nearest conditions on each way. */
  readonly lists: (readonly WayStep[])[];
  /** The position of each way in `lists`, by its conditions and the ways that lead to those. */
  readonly names: Map<string, number>;
  /** The occurrences of the conditions on all the ways, each once. */
  readonly neededOccurrences: Set<number>;
}

/** A condition as one declaration states it, bound. */
export interface DecidedGate {
  /** The occurrence that decides it. */
  readonly occurrence: number;
  /** Which of the ways to it (`GateWays.lists`) the declaration takes; absent for an answer of the place, which has one. */
  readonly way?: number;
}

/** A condition on the way to another one. */
export interface WayStep extends Pick<DecidedGate, 'way'> {
  /** The decision the way needs. */
  readonly neededCoordinate: GateCoordinate;
}

/** Where a declaration is noted again for its children. */
export interface GivingRoots extends Partial<Record<ContainerKind, number>> {
  /** The depth of its field, which tells its children from itself. */
  readonly depth: number;
}

/** What several ranks of root declarations begin with. */
export interface RankPrefix {
  /** The root declarations whose rank ends here. */
  roots?: number[];
  /** The longer ones, by their next step. */
  readonly next: Map<number, RankPrefix>;
}

/** What tells the root declarations of a template where those around them stand. */
export interface SurroundingsCell {
  /** The occurrence that holds it. */
  readonly occurrence: number;
  /** The occurrences it reads. */
  readonly around: readonly number[];
  /** Finds where those around stand from what the occurrences read. */
  readonly read: (read: StandingReader) => RootSurroundings;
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
  /** The inputs of the form, which tell its memos what to forget. */
  readonly inputs: InputCount;
  /** Counts the templates that bring no new declaration and throws at the limit (`createRepeatCounter`). */
  readonly countRepeat: (addresses: readonly string[], questions?: number) => void;
  /** Expresses where a declaration stands one step further out (`GraphInput.placeStanding`). */
  readonly placeStanding: GraphInput['placeStanding'];
  /** Writes the conditions of contributions in the terms of a template (`GraphInput.createDeclarationBinder`). */
  readonly createDeclarationBinder: GraphInput['createDeclarationBinder'];
  /** Reads the rank of a declaration in its own template (`GraphInput.readRank`). */
  readonly readRank: GraphInput['readRank'];
  /** listReadOrigins indexes all possible parents once at rule binding, when all template edges are complete. */
  parents?: ReadonlyMap<Graph, readonly Place[]>;
  /** Sibling formulas share their remaining climb and descent. Only the selected route tables survive binding. */
  routesByParent?: Map<Graph, Map<string, RecursiveRead['targetsByOrigin']>>;
}

/**
 * One graph being compiled from `GraphInput`: the form's graph or an item template, with the enclosing unit a read
 * leaves it through. Units are bound outermost first, so an enclosing unit's occurrence count is final when an
 * enclosed one reads through it.
 */
export interface CompileUnit {
  /** Compare contributions of different candidate edges. */
  readonly compareContributions: GraphInput['compareContributions'];
  /** Selected addresses and their candidate edges, indexed by first twin. */
  selectionCandidates?: Map<number, readonly EdgeInput[]>;
  /** Shared immutable absence for paths that climb above this form. */
  absentRead?: number;
  /** Where a climb out of the unit ends, by the steps that are left at its root (`climbUnits`). */
  climbs?: Map<number, Climb>;
  /** The placeholder for each occurrence of an enclosing graph that is read here, by its graph (`reachExternal`). */
  outerReads?: Map<CompileUnit, Map<number, number>>;
  /** The occurrence that decides each condition of this graph, by the slot of its host and its name. */
  boundGateIds?: Map<number, Map<string, number>>;
  /** The ways to each condition that still waits for its prerequisites, by its occurrence. */
  gateWays?: Map<number, GateWays>;
  /** The edges of the root of the template, in the order of the edges every place offers for it. */
  readonly owners?: readonly EdgeInput[];
  /**
   * Where the declarations stand that what lies below extends (`RootStanding.root`), in the ranks of the unit: those at the root of
   * the template, then those that several ways bring, in the order they are compiled (`noteMovable`).
   */
  readonly standings: Standing[];
  /** How many of them stand at the root. */
  readonly headCount: number;
  /** The same ranks by their steps, once a declaration asks what it extends (`findStanding`). */
  rootPrefixes?: RankPrefix;
  /** How those declarations stand to each other. */
  readonly order: MutableOrder;
  /** The question where a declaration at the root stands, for each one whose order can change. */
  readonly standingQuestions: ReadonlyMap<number, number>;
  /** What tells where each one stands that several ways bring, once its address is bound (`bindWalk`). */
  readonly walkedDeclarations: Map<number, WalkedAround>;
  /** Where the declarations below each field are noted that several ways bring (`getMovableRoots`). */
  readonly movableRoots: Map<number, Map<ContributionInput, number>>;
  /**
   * Of a declaration that several ways bring, by index: where it is noted again for those who ask by which ways it gives children,
   * by the container (`SlotWalk.givingWalks`). Present where these are not all ways.
   */
  readonly givingRoots: Map<number, GivingRoots>;
  /** The occurrences that hold where one of those stands, by its index. */
  readonly standingCells: Map<number, number>;
  /** The fields without a selection to whose declaration several ways lead. */
  movableFields?: number[];
  /** What tells where the declarations stand that a group at the root of a template extends, by their list (`getSurroundingsCell`). */
  readonly surroundingsCells: Map<readonly number[], SurroundingsCell>;
  /** The occurrences that hold where the declarations of an address stand, by its ways (`getSlotCell`). */
  readonly slotCells: Map<SlotWalk, number>;
  /**
   * By question, the ones whose answer is never yes without this one's. Only a question over several ways has any: the template
   * knows their conditions no more, and without this it takes the declaration for one that can be missing.
   */
  readonly answersBehind?: ReadonlyMap<number, readonly number[]>;
  /** Local occurrences that hold the answers of the place, by question. */
  answerGates?: number[];
  /** The places in this unit that use a template. */
  places?: TemplatePlace[];
  /** Occurrences that combine several conditions into one answer, by what they combine. */
  answersByConditions?: Map<string, number>;
  /** How the root declarations stand to each other, by the ones asked for (`bindPlaceOrder`). */
  placeOrders?: Map<string, PlaceOrder>;
  /** The units that use the template beside its parent. */
  users?: CompileUnit[];
  /** True for the fields below a recursive property. Coordinate 0 stands for the property and binds no rule. */
  readonly isPropertyRegion?: boolean;
  /** The graph; its fields are occurrences 0..drafts.length-1 in layout preorder. */
  readonly graph: Graph;
  /** Field drafts by local occurrence. */
  readonly drafts: FieldDraft[];
  /** The enclosing unit; null for the form's graph. */
  readonly parent: CompileUnit | null;
  /**
   * The occurrence of the enclosing graph above the root: the list of a row, and for the level below a recursive property the
   * parent of that property, because the root stands for the property itself. -1 for the form.
   */
  readonly parentOccurrence: number;
  /** The rule of each bound formula, flag or gate, by local occurrence. */
  readonly sites: Map<number, ExpressionSite>;
  /** Read lists holding a placeholder `-(e + 2)` for the unit's own external `e`, rewritten to `count + e` once the unit's occurrences are all added. */
  readonly holders: number[][];

  /** Direct access to the root and its shared read indices, including from a repeated template. */
  readonly compilation: ReadCompilation;
}

/** Where a climb over parents ends. */
export interface Climb {
  /** The unit that holds the occurrence reached. */
  readonly owner: CompileUnit;
  /** The occurrence reached, or -1 above the root of the form. */
  readonly at: number;
  /** Whether it left a template that several places use, so that the actual parents can differ between instances. */
  readonly hasLeftSharedTemplate: boolean;
}

/** What is compiled after the unit that holds it: the templates of an array or a recursive property, with its owners in order. */
export type PendingTemplate = readonly [
  unit: CompileUnit,
  id: number,
  edge: EdgeInput,
  owners?: readonly EdgeInput[],
  isPropertyRegion?: true,
];

/**
 * What tells where a declaration stands in a unit. It is the part of the unit that a mounted form keeps, for what is ordered by rank
 * across fields (`publishStandings`), so it leads to nothing else of the compilation.
 */
export interface StandingUnit
  extends Pick<
    CompileUnit,
    | 'graph'
    | 'standings'
    | 'headCount'
    | 'givingRoots'
    | 'selectionCandidates'
    | 'rootPrefixes'
  > {
  /** The edges of each field. */
  readonly drafts: readonly Pick<FieldDraft, 'edge' | 'regionEdges'>[];
  /** What reads ranks across templates. */
  readonly compilation: Pick<ReadCompilation, 'placeStanding' | 'readRank'>;
}
