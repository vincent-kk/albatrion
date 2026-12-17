import type {
  Blueprint,
  BlueprintChildEntry,
  BlueprintNode,
  EffectiveSchema,
} from '../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput } from '../../../../structures/contract/types/formInput';

/** The merged schema facets of one selection and the two facts the retyping reads. */
export interface MergedFacets {
  /** The merged envelope of the selected schema facets. */
  readonly merged: EffectiveSchema;
  /** Whether a selected facet authors `null` inside an array `type`. */
  readonly hasInlineNull: boolean;
  /** Whether no selected facet states kinds. */
  readonly usesStaticKinds: boolean;
  /** The first selected facet that states kinds; its row is the field's behavior row. */
  readonly typed?: ContributionInput;
}

/** The template and blueprint behind one edge. */
export interface EdgeSource {
  /** The edge's template. */
  readonly node: BlueprintNode;
  /** The blueprint the edge belongs to. */
  readonly blueprint: Blueprint;
  /** The child entry the edge binds; absent for the root and for item and prefix positions. */
  readonly entry?: BlueprintChildEntry;
  /** The array template of an item or prefix position; `readEntry` builds the position's entry from it. */
  readonly host?: BlueprintNode;
  /**
   * The edge's merged facets when none of its contributions carries a gate: every contribution is then selected
   * whenever the edge is live, so the merge is a fact of the layout, made once when the edge is described. Absent when
   * a gate can change the selection; `describeSchema` then merges the selection it is given.
   */
  readonly facets?: MergedFacets;
}

/** Template and blueprint by edge; filled by `describeBlueprint`, read by `readRow`, `describeSchema` and `readEntry`. */
export const edgeSources = new WeakMap<EdgeInput, EdgeSource>();
