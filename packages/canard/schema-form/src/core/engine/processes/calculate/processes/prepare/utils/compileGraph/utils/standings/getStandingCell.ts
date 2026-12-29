import type { PlacedStanding } from '../../../../../../structures/graph/types/relation';
import type { WalkedStanding } from '../../../../../../structures/graph/types/graphAdmission';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByName = Map<string, PlacedStanding>;

/**
 * Get the occurrence that holds where a declaration stands that several ways bring. What lies below it is asked again only
 * when that changes.
 * @param unit - The unit; gains the occurrence at the first use.
 * @param root - The declaration, by its index among those that others extend.
 */
export function getStandingCell(unit: CompileUnit, root: number): number {
  const known = unit.standingCells.get(root);
  if (known !== undefined) return known;
  const { field, walk, contributions, nodes } = unit.walked.get(root)!;
  const { ways, order } = walk;
  const kept: StandingsByName = new Map();
  const walked: WalkedStanding = (holds, read) => {
    const applied = contributions.flatMap(({ guards }, node) =>
      guards.every(holds) ? [node] : [],
    );
    const { standings } = walkSlot(
      walk,
      applied,
      holds,
      readSurroundings(order, read),
    );
    const node = nodes.find((each) => standings.has(each));
    const standing =
      node === undefined ? unit.order.compiled[root] : standings.get(node)!;
    const name = JSON.stringify(standing);
    const same = kept.get(name) ?? standing;
    kept.set(name, same);
    return same;
  };
  const around = [...order.read.values()];
  const needs = readNeeds([
    ...contributions.flatMap(({ guards }) => guards),
    ...ways.flat().flatMap(({ guards }) => guards),
    ...around.map((occurrence) => ({ occurrence, negated: false })),
  ]);
  const cell = addAnswer(unit, field, needs, (holds, facts) =>
    walked(holds, (occurrence) => {
      const held = facts[needs.consumed.indexOf(occurrence)];
      return isPlacedStanding(held) ? held : undefined;
    }),
  );
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(cell);
  (graph.walkedStandings ??= new Map()).set(cell, walked);
  unit.standingCells.set(root, cell);
  return cell;
}
