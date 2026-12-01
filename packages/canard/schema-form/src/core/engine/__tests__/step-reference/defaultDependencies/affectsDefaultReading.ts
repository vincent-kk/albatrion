import type { ArrayReadScope } from '../arrayReadScopes';
import { atOrBelow } from '../atOrBelow';
import type { Declaration } from '../declarations';
import type { Field } from '../types';

/**
 * Find roots of a default's solve-time inputs before following graph predecessors.
 * @param rule - Bound equation considered as an input to the reaction.
 * @param path - Pending field's canonical pointer.
 * @param scopes - Enclosing arrays whose trimming can suppress the output.
 * @param defersFormula - Whether a target's formula defers to its load default.
 * @returns Whether the equation changes the selected default or its input readings.
 */
export function affectsDefaultReading(
  rule: Declaration,
  path: string,
  scopes: readonly ArrayReadScope[] | undefined,
  defersFormula: (target: Field) => boolean,
): boolean {
  if (
    rule.kind === 'gate' &&
    rule.branches.some((branch) =>
      branch.some(
        ({ field, facets }) =>
          field.path === path && facets.defaultOrder !== undefined,
      ),
    )
  )
    return true;
  if (rule.kind === 'derived' && defersFormula(rule.field)) return false;
  return rule.changes.some(
    (field) =>
      !field.template.virtualMembers &&
      (atOrBelow(field.path, path) ||
        atOrBelow(path, field.path) ||
        scopes?.some(
          ({ array, index }) =>
            atOrBelow(array, field.path) &&
            Number(field.path.slice(array.length + 1).split('/', 1)[0]) >= index,
        )),
  );
}
