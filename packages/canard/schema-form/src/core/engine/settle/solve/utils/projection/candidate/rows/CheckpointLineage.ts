import type { ModelValue } from '../../../../../types/modelData';
import type { FormulaOrigin } from '../../../../types/arrayProjection';
import type { RecursiveDemand } from '../../../../types/recursiveDemand';

/** Inputs whose change can cut the selected occurrence's lineage boundary. */
export interface CheckpointLineage {
  /** Formula producing the actual supplied reference, including its authored rank. */
  readonly formula?: FormulaOrigin;
  /** Exact accepted reference supplied by the formula at this occurrence. */
  readonly supply?: ModelValue;
  /** Deferred request that discovery can admit or refuse in this Solve. */
  readonly demand?: RecursiveDemand;
  /** Exact admitted demand owned by this Solve's discovery table. */
  readonly admission?: RecursiveDemand;
  /** A selection edit consumed this version without retaining the displaced tree. */
  readonly changesBinding?: true;
}
