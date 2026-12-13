import { atOrBelow } from '../../atOrBelow';
import type { BudgetPath } from '../../compareBudgetPaths';
import { decodeToken } from '../../decodeToken';
import { fieldBudgetPath } from '../../fieldBudgetPath';
import type { Field } from '../../types';

/**
 * Resolve an occurrence or returned target to the layout's typed address.
 * @param fields - Layout in which the report was generated.
 * @param instance - Lifetime of a declaration or of its separately evaluated target.
 * @param path - Pointer to resolve when no lifetime is available.
 * @returns The bound address, or the longest bound prefix with unresolved name tokens.
 */
export function failureAddress(
  fields: readonly Field[],
  instance: number | undefined,
  path?: string,
): BudgetPath | undefined {
  if (instance !== undefined) {
    const field = fields.find(({ slot }) => slot.instance === instance);
    if (field) return fieldBudgetPath(field);
  }
  if (path === undefined) return undefined;
  let prefix: Field | undefined;
  for (const field of fields)
    if (
      atOrBelow(field.path, path) &&
      (!prefix || prefix.path.length < field.path.length)
    )
      prefix = field;
  if (prefix?.path === path) return fieldBudgetPath(prefix);
  const suffix = path.slice(prefix?.path.length ?? 0);
  const tokens = suffix.replace(/^\//, '').split('/').map(decodeToken);
  return [...(prefix ? fieldBudgetPath(prefix) : []), ...tokens];
}
