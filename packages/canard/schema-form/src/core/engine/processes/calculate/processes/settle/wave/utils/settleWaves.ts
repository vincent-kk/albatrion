import type { State } from '../../../../structures/state/types/state';
import { WAVE_LIMIT } from '../../constants/waveLimit';
import { failSettlement } from '../../utils/errors/failSettlement';
import { enqueue } from '../../utils/queue/enqueue';
import { grantEntries } from './entry/grantEntries';
import { readFirstForm } from './entry/readFirstForm';
import { settleFlags } from './flags/settleFlags';
import { installRequests } from './install/installRequests';
import { observeRules } from './observe/observeRules';
import { retryPending } from './observe/retryPending';
import { publishWave } from './publish/publishWave';
import { applyStructure } from './structure/applyStructure';
import { evaluateStructure } from './structure/evaluateStructure';

/**
 * Settle an installed input in waves. The layout first follows the input, and each field that appears takes its value.
 * Then every wave lets all rules read the same form, runs those that observe something new, installs what they request
 * at once, decides the layout from the result, and supplies the fields that appear. The first wave that changes nothing
 * ends the settlement, and presentation rules are decided on the settled values.
 * @param state - The state with the input installed; journaled, so a failed input can be undone.
 * @throws BudgetError when a wave past the limit still changes something, or the form grows past the structure limit.
 */
export function settleWaves(state: State): void {
  retryPending(state);
  followInput(state);
  for (let wave = 0; ; wave++) {
    const requests = observeRules(state);
    if (!requests && !evaluateStructure(state)) break;
    if (wave >= WAVE_LIMIT) failSettlement(state, 'waveLimit');
    state.work.restless.clear();
    state.work.restlessHandlers.clear();
    if (requests) {
      installRequests(state, requests);
      publishWave(state);
      evaluateStructure(state);
    }
    applyStructure(state);
    completeWave(state, false);
  }
  state.work.restless.clear();
  state.work.restlessHandlers.clear();
  settleFlags(state);
}
/** Let the layout follow the installed input. Its conditions first read the rows it added or moved where they arrive. */
function followInput(state: State): void {
  publishWave(state);
  const first = readFirstForm(state);
  const readers = first?.readers ?? [];
  for (const reader of readers) enqueue(state, reader);
  evaluateStructure(state, first);
  // From now on these conditions read the form itself.
  for (const reader of readers) enqueue(state, reader);
  applyStructure(state, first?.view);
  completeWave(state, true);
}
/** Supply the fields that appeared, from the caller's values only in the first layout, and publish the result. */
function completeWave(state: State, isInput: boolean): void {
  grantEntries(state, isInput);
  // A value for an address that stays hidden is void as a source; a caller's one stays with its object.
  state.work.parked.clear();
  state.work.writtenExtents.clear();
  publishWave(state);
}
