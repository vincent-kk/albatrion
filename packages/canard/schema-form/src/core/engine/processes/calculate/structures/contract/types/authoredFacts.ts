/**
 * The blueprint behind the calculator's input, read when a result returns to the blueprint's terms.
 * The calculation never reads these members itself; `core/__tests__/dependencyDirection.test.ts` checks it. The
 * functions it is handed read the blueprint on its behalf: `GraphInput.compareContributions`, `GraphInput.readRank`,
 * `GraphInput.orderHandlerNames`, the injection handler, `EdgeInput.layout`, `EdgeInput.readLayoutPlace`,
 * `EdgeInput.rebind` and `MountServices.guard`.
 * @module
 */
import type {
  Blueprint,
  BlueprintChildEntry,
  BlueprintNode,
  FragmentWay,
  PropertyDeclaration,
  SelectedSchema,
} from '../../../../../structures/blueprint';

/** The template and blueprint behind one edge. */
export interface AuthoredEdge {
  /** The edge's template. */
  readonly node: BlueprintNode;
  /** The blueprint the edge belongs to. */
  readonly blueprint: Blueprint;
  /** The child entry the edge binds; absent for the root and for item and prefix positions. */
  readonly entry?: BlueprintChildEntry;
  /** The array template of an item or prefix position, from which the position's entry is built. */
  readonly host?: BlueprintNode;
  /**
   * The merged schema of the edge when none of its contributions carries a gate: every contribution is then selected
   * whenever the edge is live, so the merge is a fact of the layout, made once. Absent when a gate can change the
   * selection.
   */
  readonly schema?: SelectedSchema;
}

/** The declaration behind one contribution. */
export interface AuthoredContribution {
  /** The declaration as the schema merge reads it: the authored one, or a control or element bound to the child. */
  readonly declaration: PropertyDeclaration;
  /** The template whose behavior rows the contribution's kinds select from. */
  readonly node: BlueprintNode;
  /** The ways that bring the declaration, one for each way of the contribution. */
  readonly ways: readonly FragmentWay[];
}
