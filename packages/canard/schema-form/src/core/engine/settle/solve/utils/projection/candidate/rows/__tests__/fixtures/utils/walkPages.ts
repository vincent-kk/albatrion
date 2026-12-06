/**
 * Visit the stored values of a 32-way page trie, read structurally.
 * @param page - A page, or undefined for an empty trie
 * @param visit - Called with every defined value of the leaf pages
 * @returns Nothing.
 */
export function walkPages(page: unknown, visit: (value: unknown) => void): void {
  if (!page || typeof page !== 'object') return;
  const values = Reflect.get(page, 'values') as unknown[] | undefined;
  for (const value of values ?? []) if (value !== undefined) visit(value);
  for (const child of (Reflect.get(page, 'children') as unknown[] | undefined) ?? []) walkPages(child, visit);
}
