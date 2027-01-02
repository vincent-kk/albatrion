import type {
  BlueprintGate,
  FragmentWay,
  StrategyCapability,
} from '../../../../../structures/blueprint';
import type { AuthoredEdge } from './authoredFacts';
import type { ContributionInput } from './contributionInput';
import type { GateInput } from './gateInput';
import type { Kind } from './kindInput';

/** Storage facts shared by every edge that binds one schema location. Two edges at one address with the same shape share one stored value. */
export interface ShapeInput {
  /** Authored address. */
  readonly schemaPath: string;
  /** The kinds of the node. They are those of the address when no selected contribution states any, unless `staticKinds` tells others. */
  readonly kinds: readonly Kind[];
  /** Whether its declarations make one input of a container, a field for each part, or either by a condition. */
  readonly strategy: StrategyCapability;
  /** The kinds of the form itself when no selected contribution states any, where only a condition gives it the other ones. */
  readonly staticKinds?: readonly Kind[];
  /** The contributions that have these kinds, by `ContributionInput.id`; absent where the address has no other ones. */
  readonly givers?: readonly number[];
}

/** One binding of a child under a host. Several edges with one name are candidates for one address, in fold order. */
export interface EdgeInput {
  /** The template behind the edge; the calculation never reads it itself. */
  readonly authored: AuthoredEdge;
  /** Property name, item position, or group name. */
  readonly name: string | number;
  /** An array host can supply entries at this prefix index or from this rest index onward. */
  readonly firstIndex?: number;
  /** How the edge joins host and child. */
  readonly kind: 'property' | 'item' | 'prefix' | 'virtual';
  /** Storage identity. */
  readonly shape: ShapeInput;
  /** Everything that can contribute to an occurrence through this edge, in total order: its own declarations, then controls its host addresses to it and group elements, each at its author's position. */
  readonly contributions: readonly ContributionInput[];
  /** What stands between contributions and supplies nothing itself; absent where nothing does. */
  readonly leads?: readonly LeadInput[];
  /** Member names of a virtual group, in authored order. */
  readonly members?: readonly string[];
  /** Authored address of the `$ref` this edge enters through; equal strings mean one recursive shape. */
  readonly holder?: string;
  /**
   * Read the children under an occurrence bound through this edge.
   * @returns The same object on every call
   */
  layout(): LayoutInput;
  /**
   * Read the place at which a contribution lays out the fields of the child among those of this edge. It is not its rank: the
   * first declaration of a name places it, while the last one gives its settings.
   */
  readLayoutPlace(contribution: ContributionInput): number;
  /**
   * Bind the same child with its contributions under other conditions, which its children inherit.
   * @param bound - How each contribution is bound.
   */
  rebind(bound: ReadonlyMap<ContributionInput, BoundDeclaration>): EdgeInput;
}

/** What decides the conditions around a template, in the terms of the input. Its place does, and the template asks. */
export interface PlaceAnswers {
  /** Tell whether the place decides a condition alone, because nothing below the root of the template takes part in it. */
  readonly isAround: (gate: GateInput) => boolean;
  /** Ask whether every one of some conditions around the template holds; none where the answer is always yes. */
  readonly ask: (around: readonly GateInput[]) => readonly BlueprintGate[];
  /** Ask for a condition of the property itself, which stays with the place. Present below a recursive property alone. */
  readonly askOwn?: (
    gate: GateInput,
  ) => Pick<NonNullable<BlueprintGate['answer']>, 'index' | 'isImplied'>;
}

/** How a contribution is bound again. */
export interface BoundDeclaration {
  /** Its conditions in the terms of the template. */
  readonly gates: readonly BlueprintGate[];
  /** Its ways, with their conditions in the same terms. */
  readonly ways: readonly FragmentWay[];
}

/** A declaration of the address that supplies nothing and leads to contributions: an open branch that a leaf leaves to the validator. */
export type LeadInput = Pick<
  ContributionInput,
  'id' | 'ways' | 'opens' | 'isBareReference' | 'readGiving'
>;

/** Children of one edge. */
export interface LayoutInput {
  /** Named children and virtual groups. */
  readonly properties: readonly EdgeInput[];
  /** Tuple positions; each a list of candidates. */
  readonly prefix: readonly (readonly EdgeInput[])[];
  /** Repeated item candidates. */
  readonly items?: readonly EdgeInput[];
}
