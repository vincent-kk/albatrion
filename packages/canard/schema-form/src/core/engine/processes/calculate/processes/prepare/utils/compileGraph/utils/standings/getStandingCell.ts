import type {
  SlotStandings,
  WalkedStanding,
} from '../../../../../../structures/graph/types/graphAdmission';
import type { PlacedStanding } from '../../../../../../structures/graph/types/relation';
import { isSlotStandings } from '../../../../../../structures/state/utils/selections/isSlotStandings';
import { createInputMemo } from '../../../../../../../../foundations/utils/cache/createInputMemo';
import { keepMemo } from '../../../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../../../foundations/utils/cache/readMemo';
import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';
import { getSlotCell } from './getSlotCell';

/**
 * Get the occurrence that holds where a declaration stands that several ways bring. What lies below it is asked again only
 * when that changes.
 * @param unit - The unit; gains the occurrence at the first use.
 * @param root - The declaration, by its index among those that others extend.
 */
export function getStandingCell(unit: CompileUnit, root: number): number {
  const known = unit.standingCells.get(root);
  if (known !== undefined) return known;
  const around = unit.walkedDeclarations.get(root)!;
  const slot = getSlotCell(unit, around);
  const kept = createInputMemo<PlacedStanding>(
    ANSWERS_LIMIT,
    unit.compilation.inputs,
  );
  const found = new WeakMap<SlotStandings, PlacedStanding>();
  const find: WalkedStanding['find'] = (standings) => {
    const met = found.get(standings);
    if (met) return met;
    const node = around.nodes.find((each) => standings.has(each));
    const standing =
      node === undefined ? unit.order.compiledStandings[root] : standings.get(node)!;
    const name = JSON.stringify(standing);
    const same = readMemo(kept, name) ?? standing;
    keepMemo(kept, name, same);
    found.set(standings, same);
    return same;
  };
  const cell = addAnswer(
    unit,
    around.field,
    readNeeds([{ occurrence: slot, negated: false }]),
    (_, [held]) => find(isSlotStandings(held) ? held : NOTHING_APPLIES),
  );
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(cell);
  (graph.walkedStandings ??= new Map()).set(cell, { slot, find });
  unit.standingCells.set(root, cell);
  return cell;
}

/** What stands at an address before anything is decided. */
const NOTHING_APPLIES: SlotStandings = new Map();
