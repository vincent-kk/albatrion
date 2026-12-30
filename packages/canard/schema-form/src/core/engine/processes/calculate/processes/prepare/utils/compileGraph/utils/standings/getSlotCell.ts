import type {
  SlotReader,
  SlotStandings,
  WalkedAround,
} from '../../../../../../structures/graph/types/graphAdmission';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import {
  createRecentMap,
  keepRecent,
  readRecent,
} from '../../../../../../../../foundations/utils/cache/recentMap';
import { nameFact } from '../../../../../../../../foundations/utils/cache/nameFact';
import { STANDINGS_LIMIT } from '../../../../constants/standingsLimit';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';

/**
 * Get the occurrence that holds where the declarations of an address stand. The open ways are walked once for all of them, so a
 * change of one condition costs one walk and not one for each declaration that others extend, nor one for each row: the rows of
 * a list that get the same answers share it.
 * @param unit - The unit; gains the occurrence at the first use.
 * @param around - The address.
 */
export function getSlotCell(
  unit: CompileUnit,
  { field, walk, contributions }: WalkedAround,
): number {
  const known = unit.slotCells.get(walk);
  if (known !== undefined) return known;
  const { ways, order } = walk;
  const kept = createRecentMap<string, SlotStandings>(STANDINGS_LIMIT);
  const walked = createRecentMap<string, SlotStandings>(STANDINGS_LIMIT);
  const read: SlotReader = (holds, readStanding) => {
    const applied = contributions.flatMap(({ guards }, node) =>
      guards.every(holds) ? [node] : [],
    );
    const { standings } = walkSlot(
      walk,
      applied,
      holds,
      readSurroundings(order, readStanding),
    );
    const name = JSON.stringify([...standings]);
    const same = readRecent(kept, name);
    if (same) return same;
    keepRecent(kept, name, standings);
    return standings;
  };
  const needs = readNeeds([
    ...contributions.flatMap(({ guards }) => guards),
    ...ways.flat().flatMap(({ guards }) => guards),
    ...[...(walk.asked?.values() ?? [])].flatMap((asked) => asked ?? []),
    ...[...order.read.values()].map((occurrence) => ({
      occurrence,
      negated: false,
    })),
  ]);
  const cell = addAnswer(unit, field, needs, (holds, facts) => {
    const name = facts.map(nameFact).join();
    const met = readRecent(walked, name);
    if (met) return met;
    const standings = read(holds, (occurrence) => {
      const held = facts[needs.consumed.indexOf(occurrence)];
      return isPlacedStanding(held) ? held : undefined;
    });
    keepRecent(walked, name, standings);
    return standings;
  });
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(cell);
  (graph.slotReaders ??= new Map()).set(cell, read);
  unit.slotCells.set(walk, cell);
  return cell;
}
