import type {
  SlotReader,
  SlotStandings,
  WalkedAround,
} from '../../../../../../structures/graph/types/graphAdmission';
import { listGuards } from '../../../../../../structures/graph/utils/walks/listGuards';
import { createWalkNamer } from '../../../../../../structures/state/utils/selections/createWalkNamer';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import { readSurroundings } from '../../../../../../structures/state/utils/selections/readSurroundings';
import { walkSlot } from '../../../../../../structures/state/utils/selections/walkSlot';
import {
  createInputMemo,
  keepMemo,
  readMemo,
} from '../../../../../../../../foundations/utils/cache/inputMemo';
import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
import type { PlaceOrder } from '../../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';
import { getAnswerGate } from '../bindTemplateRoot/getAnswerGate';

/**
 * Get the occurrence that holds where the declarations of an address stand. The open ways are walked once for all of them, so a
 * change of one condition costs one walk and not one for each declaration that others extend, nor one for each row: the rows of
 * a list that get the same answers share it.
 * @param unit - The unit; gains the occurrence at the first use.
 * @param around - The address.
 */
export function getSlotCell(
  unit: CompileUnit,
  { field, walk: chosen, contributions }: WalkedAround,
): number {
  const known = unit.slotCells.get(chosen);
  if (known !== undefined) return known;
  const order = bindUnread(unit, chosen.order);
  const walk = order === chosen.order ? chosen : { ...chosen, order };
  const { inputs } = unit.compilation;
  const kept = createInputMemo<SlotStandings>(ANSWERS_LIMIT, inputs);
  const walked = createInputMemo<SlotStandings>(ANSWERS_LIMIT, inputs);
  const guards = listGuards({ walk, contributions });
  const around = [...order.read.values()];
  const nameWalk = createWalkNamer({ walk, contributions });
  const read: SlotReader['walk'] = (holds, readStanding) => {
    const key = nameWalk(holds, readStanding);
    const met = readMemo(walked, key);
    if (met) return met;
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
  unit.slotCells.set(chosen, cell);
  return cell;
}

/** Bind what a walk left unread as well: what it tells of its declarations is compared with what the place tells of others. */
function bindUnread(unit: CompileUnit, order: PlaceOrder): PlaceOrder {
  if (!order.unread) return order;
  const told = [...order.unread].map(
    ([root, question]) => [root, getAnswerGate(unit, question)] as const,
  );
  return { ...order, read: new Map([...order.read, ...told]), unread: undefined };
}
