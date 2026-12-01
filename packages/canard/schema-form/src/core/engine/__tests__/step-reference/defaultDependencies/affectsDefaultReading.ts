import type { ArrayReadScope } from '../arrayReadScopes';
import { atOrBelow } from '../atOrBelow';
import type { Declaration } from '../declarations';
import { selectsDefaultAt } from './selectsDefaultAt';

/**
 * Find roots of a default's solve-time inputs before following graph predecessors.
 * @param rule - Bound equation considered as an input to the reaction.
 * @param path - Pending field's canonical pointer.
 * @param scopes - Enclosing arrays whose trimming can suppress the output.
 * @returns Whether the equation changes the selected default or its input readings.
 */
export function affectsDefaultReading(
  rule: Declaration,
  path: string,
  scopes: readonly ArrayReadScope[] | undefined,
): boolean {
  return (
    selectsDefaultAt(rule, path) ||
    rule.changes.some(
      (field) =>
        !field.template.virtualMembers &&
        (atOrBelow(field.path, path) ||
          atOrBelow(path, field.path) ||
          scopes?.some(
            ({ array, index }) =>
              atOrBelow(array, field.path) &&
              Number(field.path.slice(array.length + 1).split('/', 1)[0]) >=
                index,
          )),
    )
  );
}
