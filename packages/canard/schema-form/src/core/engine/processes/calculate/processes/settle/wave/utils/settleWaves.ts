import {
  PHASE_ENTRY,
  PHASE_INPUT,
  PHASE_REACTION,
} from '../../../../structures/state/constants/writePhase';
import type { State } from '../../../../structures/state/types/state';
import { WAVE_LIMIT } from '../../constants/waveLimit';
import { failSettlement } from '../../utils/errors/failSettlement';
import { grantEntries } from './entry/grantEntries';
import { lendLayouts } from './entry/lendLayouts';
import { returnLayouts } from './entry/returnLayouts';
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
  const loans = lendLayouts(state);
  publishWave(state);
  evaluateStructure(state);
  returnLayouts(state, loans);
  completeWave(state);
  for (let wave = 0; ; wave++) {
    const requests = observeRules(state);
    if (!requests && !evaluateStructure(state)) break;
    if (wave >= WAVE_LIMIT) failSettlement(state, 'waveLimit');
    state.restless.clear();
    state.restlessHandlers.clear();
    if (requests) {
      state.writePhase = PHASE_REACTION;
      installRequests(state, requests);
      publishWave(state);
      evaluateStructure(state);
    }
    completeWave(state);
  }
  state.restless.clear();
  state.restlessHandlers.clear();
  settleFlags(state);
  state.writePhase = PHASE_INPUT;
}
/** Let the decided layout take effect and publish what the wave leaves. */
function completeWave(state: State): void {
  const isInput = state.writePhase === PHASE_INPUT;
  applyStructure(state);
  state.writePhase = PHASE_ENTRY;
  grantEntries(state, isInput);
  // A value for an address that stays hidden is void as a source; a caller's one stays with its object.
  state.parked.clear();
  state.writtenExtents.clear();
  publishWave(state);
}
