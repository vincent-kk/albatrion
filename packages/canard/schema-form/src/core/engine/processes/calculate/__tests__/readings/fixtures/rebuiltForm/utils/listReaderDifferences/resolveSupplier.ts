import { ABSENT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { RecursiveRead } from '../../../../../../structures/graph/types/recursiveRead';
import type { State } from '../../../../../../structures/state/types/state';
import { resolveCell } from '../resolveCell';

/**
 * Follow an authored argument independently of the saved bindings and compiled parent choices.
 * @param state - The settled form, read only.
 * @param map - The instance of the rule.
 * @param binding - The host and authored argument.
 * @param differences - Collect a missing cell even if the saved binding points at the last reachable place.
 * @returns Its matching position cell, or the last reachable occurrence on a direct read.
 */
export function resolveSupplier(
  state: State,
  map: readonly number[],
  { host, read }: RecursiveRead,
  differences: string[],
): number {
  let start = 'fromRoot' in read ? 0 : map[host]!;
  if ('climbSteps' in read)
    for (let level = 0; level < read.climbSteps; level++) {
      if (state.parent[start]! < 0)
        return map.find((id) => state.kind[id] === ABSENT) ?? -1;
      start = state.parent[start]!;
    }
  const path = read.steps.map((step) =>
    Number.isSafeInteger(Number(step)) &&
    Number(step) >= 0 &&
    String(Number(step)) === String(step)
      ? Number(step)
      : step,
  );
  const { places, watched } = resolveCell(state, [start], { start: 0, path });
  const graph = state.contentTemplate[start];
  const instance = state.contentMap[start];
  const cell = graph.position.findIndex((address) => {
    if (!address) return false;
    const offset = path.length - address.path.length;
    return (
      offset >= 0 &&
      places[offset] === instance[address.start] &&
      address.path.every((step, index) => step === path[offset + index])
    );
  });
  if (cell < 0 && (places.length <= path.length || watched.length > 0))
    differences.push('unbound suffix of ' + map[host] + ' at ' + places.at(-1));
  return cell < 0 ? places.at(-1)! : instance[cell]!;
}
