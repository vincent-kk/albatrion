import type { Blueprint, BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { EdgeInput } from '../../../types/engineContract/formInput';

/** The template and blueprint behind one edge. */
export interface EdgeSource {
  /** The edge's template. */
  readonly node: BlueprintNode;
  /** The blueprint the edge belongs to. */
  readonly blueprint: Blueprint;
  /** The child entry the edge binds; absent for the root and for item and prefix positions. */
  readonly entry?: BlueprintChildEntry;
}

/** Template and blueprint by edge; filled by `describeBlueprint`, read by `readRow`, `describeSchema` and `readEntry`. */
export const edgeSources = new WeakMap<EdgeInput, EdgeSource>();
