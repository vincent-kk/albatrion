import { SETTLEMENT_BUDGET } from '../../../utils/budget/settlementBudget';
import { comparePosition } from '../../../utils/order/comparePosition';
import type { ProjectedField } from '../../types/projectedField';
import type { CandidateProjection } from '../projection/candidate/rows/CandidateProjection';
import { visitDiscoveryFrontier } from '../projection/discovery/visitDiscoveryFrontier';

/** Times one array occurrence may discover new positions in one solve. */
const ARRAY_EXPANSION_LIMIT = SETTLEMENT_BUDGET;

/**
 * Extend graph capacity to the item positions of completed formula proposals.
 * @param root - Fully evaluated projection of the current layout
 * @param positions - Current admitted capacity keyed by the array's stable slot
 * @param counts - Expansion charges shared across the solve
 * @param candidate - Candidate routes that must be rebound on the next discovery layout
 * @returns Whether a new layout is required, or the first exhausted array
 */
export const growArrayLayout = (
  root: ProjectedField,
  positions: Map<string, number>,
  counts: Map<string, number>,
  candidate?: CandidateProjection,
): { changed: boolean; exhausted?: ProjectedField } => {
  let changed = false;
  let exhausted: ProjectedField | undefined;
  for (const field of visitDiscoveryFrontier(root, 'arrays')) {
    const { array, source } = field;
    if (!array?.hasRepeatedItems || array.requestedLength <= array.boundLength)
      continue;
    const count = (counts.get(source.slot) ?? 0) + 1;
    if (count > ARRAY_EXPANSION_LIMIT) {
      if (!exhausted || comparePosition(field.rank, exhausted.rank) < 0)
        exhausted = field;
      continue;
    }
    if (exhausted) continue;
    positions.set(source.slot, array.requestedLength);
    candidate?.mark(source.path, true);
    counts.set(source.slot, count);
    changed = true;
  }
  return exhausted ? { changed, exhausted } : { changed };
};
