import { updateSelectedLeaf } from './updateSelectedLeaf';
import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { relive } from '../../../utils/presence/relive';
import { verify } from '../verify';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { resolveSelection } from '../../../../../structures/state/utils/selections/resolveSelection';
import { updateLoadProtection } from './updateLoadProtection';
import { updateSelectedFlags } from './updateSelectedFlags';
import { updateSelectedRequired } from './updateSelectedRequired';
import { storeExitBaseline } from './storeExitBaseline';

/**
 * Settle an address's selected facts and dispatch changes to the rules that read them.
 * @param state - The state currently solving.
 * @param id - The mounted selection occurrence.
 */
export function applySelection(state: State, id: number): void {
  const plan = state.template[id].selections!.get(state.local[id])!;
  const instance = state.instanceMap[id];
  const before = readSelection(state, instance[plan.twins[0]]) ?? plan.initial;
  const after = resolveSelection(state, id, plan);
  verify(state, id);
  if (before === after) return;
  if (before.field >= 0) storeExitBaseline(state, instance[before.field], before.exit);
  journalWrite(state, state.solved, id, state.solved[id]);
  state.solved[id] = after;
  if (before.field !== after.field) relive(state, instance[plan.twins[0]]);
  const field = after.field < 0 ? -1 : instance[after.field];
  if (state.loading && (before.field !== after.field || before.accept !== after.accept || before.derived !== after.derived))
    updateLoadProtection(state, instance[plan.twins[0]], field, after);
  updateSelectedFlags(state, instance, before, after);
  if (after.field < 0) return;
  const next = instance[after.field];
  if (!state.live[next]) return;
  updateSelectedRequired(state, next, before.requiredNames, after.requiredNames);
  if (state.kind[next] === LEAF) updateSelectedLeaf(state, next, before, after);
  state.readingCandidates?.add(next);
}
