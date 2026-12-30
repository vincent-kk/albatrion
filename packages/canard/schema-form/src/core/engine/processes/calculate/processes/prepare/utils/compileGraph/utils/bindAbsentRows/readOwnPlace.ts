import type { ReadInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { readAddressStep } from '../resolveArgument/utils/readAddressStep';

/**
 * Read the place of a list that an argument of its row names by an address from outside of the row, such as `../0/v` or
 * `/list/0/v`.
 * @param unit - The unit of the list.
 * @param list - The list.
 * @param argument - The argument, whose climb begins at the list.
 * @returns Its position; undefined for an address that leads elsewhere, or that begins outside of the template of the list, where
 *   the same address is another list for each of its rows.
 */
export function readOwnPlace(
  { graph, parent }: CompileUnit,
  list: number,
  argument: ReadInput,
): number | undefined {
  if (!('steps' in argument)) return undefined;
  const names: string[] = [];
  for (let at = list; graph.parent[at] >= 0; at = graph.parent[at])
    names.unshift(graph.key[at]);
  const isAbsolute = !('climbSteps' in argument);
  const climb = isAbsolute ? names.length : argument.climbSteps;
  if (climb > names.length || (isAbsolute && parent)) return undefined;
  const way = names.slice(names.length - climb);
  if (!way.every((name, at) => String(argument.steps[at]) === name))
    return undefined;
  const place = argument.steps[way.length];
  const position = place === undefined ? undefined : readAddressStep(place);
  return typeof position === 'number' ? position : undefined;
}
