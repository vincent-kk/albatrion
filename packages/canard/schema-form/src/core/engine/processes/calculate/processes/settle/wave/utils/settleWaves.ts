import type { State } from '../../../../structures/state/types/state';
import { findRoot } from '../../../../structures/state/utils/selections/findRoot';
import { WAVE_LIMIT } from '../../constants/waveLimit';
import { failSettlement } from '../../utils/errors/failSettlement';
import { type Overtime, createOvertime } from './createOvertime';
import { completeWave } from './entry/completeWave';
import { followInput } from './entry/followInput';
import { followLayout } from './entry/followLayout';
import { settleFlags } from './flags/settleFlags';
import { installRequests } from './install/installRequests';
import { observeRules } from './observe/observeRules';
import { publishUnseen } from './observe/publishUnseen';
import { retryPending } from './observe/retryPending';
import { publishWave } from './publish/publishWave';
import { evaluateStructure } from './structure/evaluateStructure';

/**
 * Settle an installed input in waves. The layout first follows the input, and each field that appears takes its value.
 * Then every wave lets all rules read the same form, runs those that observe something new, installs what they request
 * at once, decides the layout from the result, and supplies the fields that appear. The first wave that changes nothing
 * ends the settlement, and presentation rules are decided on the settled values.
 * @param state - The state with the input installed; journaled, so a failed input can be undone.
 * @throws BudgetError when the input goes around in a cycle after the waves every input may take, or the form grows past
 *   the structure limit.
 */
export function settleWaves(state: State): void {
  retryPending(state);
  followInput(state);
  let overtime: Overtime | undefined;
  for (let wave = 0; ; wave++) {
    const requests = observeRules(state);
    if (!requests && !evaluateStructure(state, false)) break;
    if (wave >= WAVE_LIMIT) {
      state.work.waves = wave;
      overtime ??= createOvertime(state);
      if (!overtime.isAdvancing()) failSettlement(state, 'waveLimit');
    }
    state.work.restlessRules.length = 0;
    state.work.restlessHandlers.length = 0;
    if (requests) {
      installRequests(state, requests);
      publishWave(state);
      evaluateStructure(state, false);
    }
    followLayout(state, false);
    overtime?.noteRows();
    completeWave(state, false);
  }
  // What no handler looked at has to be up to date for the first one of the next input.
  if (state.injections) publishUnseen(state, findRoot(state), new Map());
  settleFlags(state);
}
