import { isArrayTemplate } from './isArrayTemplate';
import type { Field } from './types';

/** A reader below a potentially truncated array and its position in that array. */
export interface ArrayReadScope {
  /** Canonical path of the truncating container. */
  array: string;
  /** Index that a nonempty sibling at or beyond this position can expose. */
  index: number;
}

/**
 * Identify array suffixes that can affect each field's projected availability.
 * @param fields - Layout including fields with currently inactive overlays.
 * @returns All enclosing truncation scopes for the paths that have slots.
 */
export function arrayReadScopes(
  fields: readonly Field[],
): ReadonlyMap<string, readonly ArrayReadScope[]> {
  const truncates = new Set(
    fields.filter((field) => isArrayTemplate(field.template) && canTrim(field)),
  );
  const result = new Map<string, ArrayReadScope[]>();
  for (const field of fields) {
    const parent = field.parent;
    if (!parent) continue;
    const scopes = result.get(parent.path) ?? [];
    if (truncates.has(parent))
      result.set(field.path, [
        ...scopes,
        { array: parent.path, index: Number(field.name) },
      ]);
    else if (scopes.length > 0) result.set(field.path, scopes);
  }
  return result;
}

/** Check the base facet and possible parent overlays for truncation. */
function canTrim(field: Field): boolean {
  return (
    Boolean(field.template.base.omitTrailingEmpty) ||
    (field.parent?.template.gates.some(({ branches }) =>
      branches.some((branch) =>
        branch.some(
          ({ target, facets }) =>
            target === field.template && facets.omitTrailingEmpty === true,
        ),
      ),
    ) ??
      false)
  );
}
