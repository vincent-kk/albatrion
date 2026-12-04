import type { BlueprintNode } from '../../../blueprint';
import type { solveFieldProjection } from '../utils/projection/solveFieldProjection';
import type { ProjectedField } from './projectedField';

/** Current source binding and undecided projection of one static root child. */
export interface CanonicalLeafBinding {
  /** Root layout that bound this child, including its declaring frame. */
  readonly host: BlueprintNode;
  /** Canonical child reading before any equations run. */
  readonly field: ProjectedField;
  /** Selected declarations and their immutable source binding. */
  readonly prepared: ReturnType<typeof solveFieldProjection>;
}
