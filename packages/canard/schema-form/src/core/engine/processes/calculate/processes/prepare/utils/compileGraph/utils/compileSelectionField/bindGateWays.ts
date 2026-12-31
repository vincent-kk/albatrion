import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit, WayStep } from '../../../../types/compileUnit';
import { bindAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer';
import { nameDecision } from '../bindTemplateRoot/bindPlaceAnswers/nameDecision';

/**
 * Bind what each condition of a unit waits for: it is asked while the conditions of any way to it hold.
 * @param unit - The unit, after every declaration and every place in it named the conditions it needs; its graph gains the
 *   prerequisites and `gateWays` is emptied.
 */
export function bindGateWays(unit: CompileUnit): void {
  const { gateWays, graph } = unit;
  if (!gateWays) return;
  const bound = new Set<number>();
  const bind = (occurrence: number): void => {
    const ways = gateWays.get(occurrence);
    if (!ways || bound.has(occurrence)) return;
    bound.add(occurrence);
    const { input, host, consumedOccurrences, lists } = ways;
    for (const { neededCoordinate } of lists.flat()) bind(neededCoordinate.occurrence);
    const prerequisites = joinWays(unit, host, lists);
    (graph.boundGates ??= new Map()).set(occurrence, {
      input,
      host,
      prerequisites,
    });
    for (const needed of prerequisites)
      if (!consumedOccurrences.includes(needed.occurrence))
        consumedOccurrences.push(needed.occurrence);
  };
  for (const occurrence of gateWays.keys()) bind(occurrence);
  gateWays.clear();
}

/** Tell the conditions that hold exactly while those of one way do. */
function joinWays(
  unit: CompileUnit,
  host: number,
  lists: readonly (readonly WayStep[])[],
): readonly GateCoordinate[] {
  const ways = lists.map((list) => listConditions(unit, list));
  if (ways.length === 1) return ways[0];
  if (ways.some((way) => way.length === 0)) return [];
  const { occurrence } = bindAnswer(unit, host, ways);
  return [{ occurrence, negated: false }];
}

/**
 * List what a way needs. A condition with one way holds only while that way is open. One with several can hold by another way,
 * so the conditions of the way that was taken stand beside it, each once: several conditions can wait for one.
 */
const listConditions = (
  unit: CompileUnit,
  steps: readonly WayStep[],
  taken: Set<string> = new Set(),
): readonly GateCoordinate[] =>
  steps.flatMap(({ neededCoordinate, way }) => {
    const lists = unit.gateWays!.get(neededCoordinate.occurrence)?.lists ?? [];
    if (lists.length < 2) return [neededCoordinate];
    const name = `${nameDecision(neededCoordinate)} ${way}`;
    if (taken.has(name)) return [];
    taken.add(name);
    return [...listConditions(unit, lists[way!], taken), neededCoordinate];
  });
