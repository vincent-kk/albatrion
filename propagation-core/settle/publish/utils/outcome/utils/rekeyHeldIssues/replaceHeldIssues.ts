/**
 * Replace issues in one held list and drop the perished ones, keeping order (product `rekeyValidationIssuePaths.ts`
 * `rewriteIssues`).
 * @param issues - The held list in its current order.
 * @param replace - The replacement of an issue: an issue, null for a perished one, undefined for an unchanged one.
 * @returns A new list only when some issue was replaced or dropped; unchanged issues keep their identity.
 */
export function replaceHeldIssues<Item>(issues: readonly Item[], replace: (issue: Item) => Item | null | undefined): Item[] | undefined {
  let next: Item[] | undefined;
  for (let index = 0; index < issues.length; index++) {
    const replacement = replace(issues[index]);
    if (replacement !== undefined) next ??= issues.slice(0, index);
    const current = replacement === undefined ? issues[index] : replacement;
    if (current !== null) next?.push(current);
  }
  return next;
}
