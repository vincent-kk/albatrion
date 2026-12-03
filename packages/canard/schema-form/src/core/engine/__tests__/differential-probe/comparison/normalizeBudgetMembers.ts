/** A named occurrence in a lineage-budget failure. */
interface BudgetMember {
  /** Current path of the refused charge. */
  readonly path: string | undefined;
  /** Authored declaration whose charge was refused. */
  readonly schemaPath?: string;
  /** Runtime ID of the first charge in this group. */
  readonly origin?: number;
}

/**
 * Compare refused origin groups by participant path, independent of allocated IDs.
 * @param members - Reported participant paths, declarations, and volume origins.
 * @returns Participants with the first path naming their volume group.
 */
export function normalizeBudgetMembers(members: readonly BudgetMember[]) {
  if (!members.some(({ origin }) => origin !== undefined))
    return members.map(({ path, schemaPath }) => ({ path, schemaPath }));
  const byPath = [...members].sort(
    (left, right) =>
      (left.path ?? '').localeCompare(right.path ?? '') ||
      (left.schemaPath ?? '').localeCompare(right.schemaPath ?? ''),
  );
  const roots = new Map<string, string | undefined>();
  return byPath.map(({ path, schemaPath, origin }) => {
    if (origin === undefined) return { path, schemaPath };
    const key = JSON.stringify([origin, schemaPath]);
    if (!roots.has(key)) roots.set(key, path);
    return { path, schemaPath, origin: roots.get(key) };
  });
}
