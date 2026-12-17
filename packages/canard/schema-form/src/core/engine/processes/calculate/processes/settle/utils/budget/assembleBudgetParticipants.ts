import type { BudgetDeclaration, BudgetParticipant } from '../../../../structures/state/types/budgetParticipant';

/** The detected address, bound declaration and optional frozen volume origin. */
export type ParticipantCoordinates = readonly [path: string, declaration: BudgetDeclaration, origin?: string];

/**
 * Freeze each distinct participant once, in detection order.
 * @param coordinates - Participants reached by this refusal, in its canonical order.
 * @param earlier - Previously detected participants in this Solve, if any.
 * @returns The report's single list, with earlier participants first.
 */
export function assembleBudgetParticipants(coordinates: readonly ParticipantCoordinates[], earlier: readonly BudgetParticipant[] = []): BudgetParticipant[] {
  const seen = new Set(earlier.map(participantKey));
  const participants = earlier.slice();
  for (const [path, { schemaPath, kind }, origin] of coordinates) {
    const participant = { path, schemaPath, kind, ...(origin !== undefined && { origin }) };
    const key = participantKey(participant);
    if (seen.has(key)) continue;
    seen.add(key);
    participants.push(participant);
  }
  return participants;
}

/** Key one declaration's attachment independently of the originating volume group. */
function participantKey({ path, schemaPath, kind }: BudgetParticipant): string {
  return JSON.stringify([path, schemaPath, kind]);
}
