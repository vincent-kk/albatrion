import type { BlueprintGate } from '../../../../../structures/blueprint';
import type { AuthoredEdge } from './authoredFacts';
import type { ContributionInput } from './contributionInput';
import type { GateInput } from './gateInput';
import type { Kind } from './kindInput';

/** Storage facts shared by every edge that binds one schema location. Two edges at one address with the same shape share one stored value. */
export interface ShapeInput {
  /** Authored address. */
  readonly schemaPath: string;
  /** Kinds of the address when no selected contribution states any. */
  readonly kinds: readonly Kind[];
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
   * Bind the same child with some of its contributions, each under other conditions, which its children inherit.
   * @param kept - Every contribution that stays, with how it is bound.
   */
  rebind(kept: ReadonlyMap<ContributionInput, BoundDeclaration>): EdgeInput;
}

/** How a contribution is bound again. */
export interface BoundDeclaration {
  /** The answer of the place that stands for the conditions around the template; absent where none is around it. */
  readonly around?: BlueprintGate;
  /** The answer for each condition of the contribution that the declaration states itself; absent where it keeps those. */
  readonly own?: ReadonlyMap<GateInput, NonNullable<BlueprintGate['answer']>>;
  /** The contribution at whose place it lays out its fields: the first of those it stands for. */
  readonly layoutPlace: ContributionInput;
}

/** Children of one edge. */
export interface LayoutInput {
  /** Named children and virtual groups. */
  readonly properties: readonly EdgeInput[];
  /** Tuple positions; each a list of candidates. */
  readonly prefix: readonly (readonly EdgeInput[])[];
  /** Repeated item candidates. */
  readonly items?: readonly EdgeInput[];
}
