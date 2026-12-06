/**
 * Compare every internal page's `count` with the occupied cells below it, read structurally.
 * @param page - Root page of a counted page trie, or undefined
 * @param violations - Receives one line per page whose count differs
 * @returns The occupied cells below the page.
 */
export function readCountViolations(page: unknown, violations: string[]): number {
  if (!page || typeof page !== 'object') return 0;
  const values = Reflect.get(page, 'values') as unknown[] | undefined;
  if (values) return values.filter((value) => value !== undefined).length;
  let occupied = 0;
  for (const child of Reflect.get(page, 'children') as unknown[]) occupied += readCountViolations(child, violations);
  const count = Reflect.get(page, 'count');
  if (count !== occupied) violations.push(`page at ${Reflect.get(page, 'start')}: count ${count}, occupied ${occupied}`);
  return occupied;
}
