import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BlueprintGate, GateWays } from '../../types/node';
import { createBlueprintGate } from './createBlueprintGate';
import { describeGate } from './describeGate';

/**
 * Join the conditions of the ways that bring one declaration to its address: they hold exactly while those of one way do. What
 * every way begins or ends with stands apart, so that a reader finds it as it does on a declaration with one way. The order
 * stays, because a condition is only asked while those before it hold.
 * @param known - Every joined condition of the blueprint by what it asks, so that declarations with the same ways ask one; gains
 *   a new one.
 * @param schemaPath - The authored address of the declaration.
 * @param lists - The conditions of each way.
 * @returns The conditions; none when one way has none.
 */
export function joinGates(
  known: Map<string, GateWays>,
  schemaPath: string,
  lists: readonly (readonly BlueprintGate[])[],
): readonly BlueprintGate[] {
  if (lists.length === 1) return lists[0];
  const ways = [...new Map(lists.map((list) => [nameList(list), list])).values()];
  if (ways.length === 1) return ways[0];
  const shortest = Math.min(...ways.map(({ length }) => length));
  const countShared = (limit: number, read: (list: readonly BlueprintGate[], at: number) => BlueprintGate) => {
    let count = 0;
    while (count < limit && new Set(ways.map((list) => nameGate(read(list, count)))).size === 1) count++;
    return count;
  };
  const before = countShared(shortest, (list, at) => list[at]);
  const after = countShared(shortest - before, (list, at) => list[list.length - 1 - at]);
  const [first] = ways;
  const start = first.slice(0, before);
  const end = first.slice(first.length - after);
  const between = ways.map((list) => list.slice(before, list.length - after));
  if (between.some(({ length }) => length === 0)) return [...start, ...end];
  const name = between.map(nameList).sort().join();
  const condition = known.get(name) ?? Object.freeze({ id: known.size, lists: between });
  known.set(name, condition);
  return [...start, createBlueprintGate({ kind: 'ways', schemaPath, condition }), ...end];
}

/** Name a condition so that equal ones have one name. */
const nameGate = (gate: BlueprintGate): string => JSON.stringify(describeGate(gate));

/** Name a list of conditions in the same way. */
const nameList = (list: readonly BlueprintGate[]): string =>
  JSON.stringify(list.length === 0 ? EMPTY_ARRAY : list.map(describeGate));
