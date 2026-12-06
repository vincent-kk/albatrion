import type { InstanceId } from '../../../../types/address';
import { CheckpointRadix } from '../../projection/candidate/rows/CheckpointRadix';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { FlagOccurrence } from '../FlagOccurrence';

/**
 * Address invalidated flag entries directly in the predecessor's preorder.
 * @param instances - Dependency owners whose expression requires evaluation
 * @param before - Previously selected flags keyed by live occurrence
 * @returns Ordered range lookup visiting only affected occurrences.
 */
export function readAffectedFlagOccurrences(
  instances: Iterable<InstanceId>, before: PreorderContributors<FlagOccurrence>,
) {
  let affected = new CheckpointRadix<FlagOccurrence>();
  for (const instance of instances) {
    const winner = before.readWinner(String(instance));
    const position = winner && before.readPosition(winner);
    if (winner && position !== undefined) affected = affected.with(String(position).padStart(16, '0'), winner.value);
  }
  return affected;
}
