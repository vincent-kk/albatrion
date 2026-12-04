import type { BlueprintChildEntry, BlueprintNode } from '../../../blueprint';
import type { solveFieldProjection } from '../utils/projection/solveFieldProjection';
import type { ProjectedField } from './projectedField';

/** Current source binding and undecided projection of one static root child. */
export interface CanonicalLeafBinding {
  /** Root layout that bound this child, including its declaring frame. */
  readonly host: BlueprintNode;
  /** Authored edge owning this binding. */
  readonly entry: BlueprintChildEntry;
  /** Canonical child reading before any equations run. */
  readonly field: ProjectedField;
  /** Prepared selection for replay when formulas can change this reading. */
  readonly prepared?: ReturnType<typeof solveFieldProjection>;
}
