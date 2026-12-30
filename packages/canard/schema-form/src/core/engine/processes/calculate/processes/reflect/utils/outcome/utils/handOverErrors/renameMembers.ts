/**
 * Replace members of a set and keep its order, which decides the order of the form's list of errors.
 * @param members - A set of records, changed in place; none has no member
 * @param successors - The new member for each one that ended
 */
export function renameMembers<Member>(
  members: Set<Member> | undefined,
  successors: ReadonlyMap<unknown, Member & object>,
): void {
  if (!members?.size) return;
  const ordered = [...members];
  if (!ordered.some((member) => successors.has(member))) return;
  members.clear();
  for (const member of ordered) members.add(successors.get(member) ?? member);
}
