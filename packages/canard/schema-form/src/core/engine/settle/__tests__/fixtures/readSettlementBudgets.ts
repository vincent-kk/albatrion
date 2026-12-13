import type { SettlementOutcome } from '../../types/operation';

/**
 * Read each budget recorded by settlement before public transport.
 * @param outcome - Completed engine settlement.
 * @returns Budget phases and ordered canonical participants.
 */
export function readSettlementBudgets(
  outcome: Extract<SettlementOutcome, { kind: 'settled' }>,
) {
  return outcome.reports.flatMap((report) => {
    if (report.kind !== 'budget') return [];
    return [
      {
        phase: report.phase,
        members: report.participants.map(({ path, schemaPath, origin }) => ({
          path,
          schemaPath,
          ...(origin !== undefined && { origin }),
        })),
      },
    ];
  });
}
