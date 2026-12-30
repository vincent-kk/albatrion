import type {
  SlotReader,
  SlotStandings,
  WalkedAround,
} from '../../../../../../structures/graph/types/graphAdmission';
import { listGuards } from '../../../../../../structures/graph/utils/walks/listGuards';
import { getWalkReader } from '../../../../../../structures/state/utils/selections/getWalkReader';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import {
  createInputMemo,
  keepMemo,
  readMemo,
} from '../../../../../../../../foundations/utils/cache/inputMemo';
import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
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
  const { order } = walk;
  const { inputs } = unit.compilation;
  const kept = createInputMemo<SlotStandings>(ANSWERS_LIMIT, inputs);
  const walked = createInputMemo<SlotStandings>(ANSWERS_LIMIT, inputs);
  const guards = listGuards({ walk, contributions });
  const around = [...order.read.values()];
  const reader = getWalkReader({ walk, contributions });
  reader.share();
  const read: SlotReader['walk'] = (holds, readStanding) => {
    const key = reader.name(holds, readStanding);
    const met = readMemo(walked, key);
    if (met) return met;
    const { standings } = reader.walk(key, holds, readStanding);
    const name = JSON.stringify([...standings]);
    const same = readMemo(kept, name);
    if (!same) keepMemo(kept, name, standings);
    keepMemo(walked, key, same ?? standings);
    return same ?? standings;
  };
  const needs = readNeeds([
    ...guards,
    ...around.map((occurrence) => ({ occurrence, negated: false })),
  ]);
  const cell = addAnswer(unit, field, needs, (holds, facts) =>
    read(holds, (occurrence) => {
      const held = facts[needs.consumed.indexOf(occurrence)];
      return isPlacedStanding(held) ? held : undefined;
    }),
  );
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(cell);
  (graph.slotReaders ??= new Map()).set(cell, { guards, around, walk: read });
  unit.slotCells.set(walk, cell);
  return cell;
}
