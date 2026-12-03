/** Public diagnostic coordinates of one refused budget charge. */
interface BudgetMember {
  /** Current path of the refused charge. */
  readonly path: string | undefined;
  /** Authored declaration whose charge was refused. */
  readonly schemaPath?: string;
  /** Frozen first-charge path of the overflowing group. */
  readonly origin?: string;
}

/**
 * Compare budget declarations and addresses in their original report order.
 * @param members - Participants in the order emitted by an interpreter.
 * @returns Comparable coordinates for each participant.
 */
export function normalizeBudgetMembers(members: readonly BudgetMember[]) {
  return members.map(({ path, schemaPath, origin }) => ({
    path,
    schemaPath,
    ...(origin !== undefined && { origin }),
  }));
}
