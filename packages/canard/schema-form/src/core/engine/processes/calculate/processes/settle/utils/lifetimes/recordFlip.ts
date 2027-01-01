import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { SHOWN_TYPE } from '../../constants/shownType';
import {
  RECURSION_DEPTH_LIMIT,
  STRUCTURE_LIMIT,
} from '../../constants/structureLimit';
import { failSettlement } from '../errors/failSettlement';
import { journalWrite } from '../journal/journalWrite';
import { reliveSelectedFlags } from '../selections/reliveSelectedFlags';
import { exceedsDepth } from './exceedsDepth';
import { flipFlags } from './flipFlags';
import { standsInRecursion } from './standsInRecursion';

/**
 * Set the liveness of a field and list its first change of the operation, from which its lifetime is settled
 * (`settleLifetimes`). The presentation rules of the field come and go with it. The only place that changes liveness, so no
 * field appears or ends unnoticed, nor does an address of several types show another one without the position cells that
 * pass it.
 * @param state - The mounted state. Journals `live`, counts live fields, appends to `flippedOccurrences`, queues or rests the rules,
 *   marks those cells for a rebind and notes a field past the depth limit that may show for this step
 *   (`SettlementWork.deepFields`).
 * @param id - A field or virtual group whose liveness differs from `on`.
 * @param on - The new liveness.
 * @throws BudgetError when the form shows more fields, or a recursion reaches deeper, than it may.
 */
export function recordFlip(state: State, id: number, on: boolean): void {
  journalWrite(state, 'live', id);
  state.live[id] = on;
  const cells = state.watch[state.slot[id]]?.get(SHOWN_TYPE);
  if (cells) for (const cell of cells) state.rebinds.add(cell);
  if (state.kind[id] !== VIRTUAL) state.liveCount += on ? 1 : -1;
  const { fixedFlags, flagNames } = state.template[id];
  const flags = fixedFlags?.get(state.local[id]);
  if (flags) flipFlags(state, state.instanceMap[id], flags, on);
  if (flagNames) reliveSelectedFlags(state, id, on);
  const isDeep =
    on && state.depth[id] > RECURSION_DEPTH_LIMIT && standsInRecursion(state, id);
  if (state.liveCount > STRUCTURE_LIMIT || (isDeep && exceedsDepth(state, id)))
    failSettlement(state, 'structureLimit');
  if (isDeep) state.work.deepFields.add(id);
  if (state.baseFlipAt[id] >= state.baselineOp) return;
  state.baseFlipAt[id] = state.operation;
  state.flippedOccurrences.push(id);
}
