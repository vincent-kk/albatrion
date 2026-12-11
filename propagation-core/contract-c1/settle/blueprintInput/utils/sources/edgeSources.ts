import type { Blueprint, BlueprintNode } from '../../../../blueprint';
import type { EdgeInput } from '../../../types/engineContract/formInput';

/** The template and blueprint behind one edge. */
export interface EdgeSource {
  /** The edge's template. */
  readonly node: BlueprintNode;
  /** The blueprint the edge belongs to. */
  readonly blueprint: Blueprint;
}

/** Template and blueprint by edge; filled by `describeBlueprint`, read by `readRow` and `describeSchema`. */
export const edgeSources = new WeakMap<EdgeInput, EdgeSource>();
