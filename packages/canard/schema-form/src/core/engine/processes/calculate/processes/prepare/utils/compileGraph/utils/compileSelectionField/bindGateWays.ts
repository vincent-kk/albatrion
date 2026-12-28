import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer';

/**
 * Bind what each condition of a unit waits for: it is asked while the conditions of any way to it hold.
 * @param unit - The unit, after every declaration and every place in it named the conditions it needs; its graph gains the
 *   prerequisites and `gateWays` is emptied.
 */
export function bindGateWays(unit: CompileUnit): void {
  const { gateWays, graph } = unit;
  if (!gateWays) return;
  const bind = (occurrence: number): void => {
    const ways = gateWays.get(occurrence);
    if (!ways) return;
    gateWays.delete(occurrence);
    const { input, host, consumed } = ways;
    const lists = [...ways.lists.values()];
    for (const needed of lists.flat()) bind(needed.occurrence);
    const prerequisites = joinWays(unit, host, lists);
    (graph.boundGates ??= new Map()).set(occurrence, {
      input,
      host,
      prerequisites,
    });
    for (const needed of prerequisites)
      if (!consumed.includes(needed.occurrence))
        consumed.push(needed.occurrence);
  };
  for (const occurrence of [...gateWays.keys()]) bind(occurrence);
}

/** Tell the conditions that hold exactly while those of one list do. */
function joinWays(
  unit: CompileUnit,
  host: number,
  lists: readonly (readonly GateCoordinate[])[],
): readonly GateCoordinate[] {
  if (lists.length === 1) return lists[0];
  if (lists.some((list) => list.length === 0)) return [];
  const { occurrence } = bindAnswer(unit, host, lists);
  return [{ occurrence, negated: false }];
}
