import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import {
  RECURSION_DEPTH_LIMIT,
  STRUCTURE_LIMIT,
} from '../../constants/structureLimit';
import { failSettlement } from '../errors/failSettlement';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set the liveness of a field and list its first change of the operation, from which its lifetime is settled
 * (`settleLifetimes`). The only place that changes liveness, so no field appears or ends unnoticed.
 * @param state - The mounted state. Journals `live`, counts live fields and appends to `flipped`.
 * @param id - A field or virtual group whose liveness differs from `on`.
 * @param on - The new liveness.
 * @throws BudgetError when the form shows more fields, or a recursion reaches deeper, than it may.
 */
export function recordFlip(state: State, id: number, on: boolean): void {
  journalWrite(state, 'live', id);
  state.live[id] = on;
  if (state.kind[id] !== VIRTUAL) state.liveCount += on ? 1 : -1;
  if (state.liveCount > STRUCTURE_LIMIT || (on && isTooDeep(state, id)))
    failSettlement(state, 'structureLimit');
  if (state.baseFlipAt[id] >= state.baselineOp) return;
  state.baseFlipAt[id] = state.operation;
  state.flipped.push(id);
}
/** Tell whether a field of a form that refers to itself lies past the depth limit. */
const isTooDeep = ({ graph, depth }: State, id: number): boolean =>
  graph.hasRecursiveLayout === true && depth[id] > RECURSION_DEPTH_LIMIT;
