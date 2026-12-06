import { sameModelValue } from '../../../../../../utils/readings/sameModelValue';
import type { RecursiveDemand } from '../../../../../types/recursiveDemand';
import type { CheckpointLineage } from '../CheckpointLineage';
import { sameFormulaOrigin } from './sameFormulaOrigin';

/**
 * Compare discovery coordinates carried across otherwise identical groupings.
 * @param prior - Selected demand known at the earlier checkpoint
 * @param next - Demand formed by the current projection
 * @returns Whether the demand uses the same slot, path and selected declaration.
 */
function sameDemand(prior: RecursiveDemand | undefined, next: RecursiveDemand | undefined): boolean {
  return prior === next || (!!prior && !!next && prior.ownerSlot === next.ownerSlot &&
    prior.declaration === next.declaration && sameModelValue(prior.path, next.path, true) &&
    sameModelValue(prior.order, next.order, true));
}

/**
 * Reopen geometry only while its supply and allocation identity still agrees.
 * @param prior - Source and demand evidence at the preceding occurrence
 * @param next - Source and demand evidence at this occurrence
 * @returns Whether the current projection keeps the same lineage boundary.
 */
export function sameCheckpointLineage(prior: CheckpointLineage | undefined, next: CheckpointLineage | undefined): boolean {
  return !prior?.changesBinding && !next?.changesBinding && (prior === next ||
    (sameFormulaOrigin(prior?.formula, next?.formula) &&
    Object.is(prior?.supply, next?.supply) && sameDemand(prior?.demand, next?.demand) &&
    prior?.admission === next?.admission));
}
