import type {
  SlotReader,
  SlotStandings,
  WalkedAround,
} from '../../../../../../structures/graph/types/graphAdmission';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByName = Map<string, SlotStandings>;

/**
 * Get the occurrence that holds where the declarations of an address stand. The open ways are walked once for all of them, so a
 * change of one condition costs one walk and not one for each declaration that others extend.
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
  const kept: StandingsByName = new Map();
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
    const same = kept.get(name) ?? standings;
    kept.set(name, same);
    return same;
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
  const cell = addAnswer(unit, field, needs, (holds, facts) =>
    read(holds, (occurrence) => {
      const held = facts[needs.consumed.indexOf(occurrence)];
      return isPlacedStanding(held) ? held : undefined;
    }),
  );
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(cell);
  (graph.slotReaders ??= new Map()).set(cell, read);
  unit.slotCells.set(walk, cell);
  return cell;
}
