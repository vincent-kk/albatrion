import type { DeclarationEvaluation } from '../../../../types/settlementFailure';
import type { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';
import type { FlagOccurrence } from '../FlagOccurrence';

/**
 * Expand a stable ordered success range only for the operation's reports.
 * @param flags - Sealed predecessor's real expression cells
 * @param from - First borrowed position in this range
 * @param until - First position outside the borrowed range
 * @returns Ordered successes that can clear earlier errors.
 */
export function* readSharedFlagReports(
  flags: PreorderContributors<FlagOccurrence>, from: number, until: number,
): Iterable<DeclarationEvaluation> {
  for (const [, cell] of flags.readRange(from, until))
    for (const { reports, proof } of cell.attempts)
      if (reports && proof)
        yield { instance: proof.instance, declaration: proof.expression.schemaPath, error: undefined };
}
