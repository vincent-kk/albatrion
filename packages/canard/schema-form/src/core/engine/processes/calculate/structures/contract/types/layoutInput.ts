import type { AuthoredEdge } from './authoredFacts';
import type { ContributionInput } from './contributionInput';
import type { Kind } from './kindInput';

/** Storage facts shared by every edge that binds one schema location. Two edges at one address with the same shape share one stored value. */
export interface ShapeInput {
  /** Authored address. */
  readonly schemaPath: string;
  /** Kinds of the address when no selected contribution states any. */
  readonly kinds: readonly Kind[];
  /** True when a union of kinds has its own container routes. */
  readonly separateUnionRoutes: boolean;
  /**
   * Read the source-only addresses below a terminal shape; absent when it has none.
   * @returns The layout of the shape's root address
   */
  storedLayout?(): StoredLayoutInput;
}

/** Typed addresses inside an opaque stored value. */
export interface StoredLayoutInput {
  /** Some formula targets this address. */
  readonly derived: boolean;
  /**
   * Follow one name or position.
   * @param step - A property name or an array position
   * @returns The address reached, or undefined when the schema declares none there
   */
  descend(step: string | number): StoredLayoutInput | undefined;
}

/** One binding of a child under a host. Several edges with one name are candidates for one address, in fold order. */
export interface EdgeInput {
  /** The template behind the edge; the calculation never reads it itself. */
  readonly authored: AuthoredEdge;
  /** Property name, item position, or group name. */
  readonly name: string | number;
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
