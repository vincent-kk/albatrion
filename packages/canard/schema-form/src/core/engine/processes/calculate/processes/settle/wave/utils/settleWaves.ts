import type { State } from '../../../../structures/state/types/state';
import { COMPACTION_INTERVAL, WAVE_LIMIT } from '../../constants/waveLimit';
import { failSettlement } from '../../utils/errors/failSettlement';
import { compactJournal } from '../../utils/journal/compactJournal';
import { type Overtime, createOvertime } from './createOvertime';
import { divideLoaded } from './entry/divideLoaded';
import { dropHiddenCarried } from './entry/dropHiddenCarried';
import { type FormCopy, copyForm } from './entry/firstReading/copyForm';
import { grantEntries } from './entry/grantEntries';
import { isHiddenRow } from './entry/isHiddenRow';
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
 * @throws BudgetError when the input goes around in a cycle after the waves every input may take, or the form grows past
 *   the structure limit.
 */
export function settleWaves(state: State): void {
  retryPending(state);
  followInput(state);
  let overtime: Overtime | undefined;
  for (let wave = 0; ; wave++) {
    const requests = observeRules(state);
    if (!requests && !evaluateStructure(state)) break;
    if (wave >= WAVE_LIMIT) {
      state.work.waves = wave;
      overtime ??= createOvertime(state);
      if (!overtime.isAdvancing()) failSettlement(state, 'waveLimit');
    }
    if (wave % COMPACTION_INTERVAL === COMPACTION_INTERVAL - 1)
      compactJournal(state);
    state.work.restless.clear();
    state.work.restlessHandlers.clear();
    if (requests) {
      installRequests(state, requests);
      publishWave(state);
      evaluateStructure(state);
    }
    applyStructure(state);
    overtime?.noteRows();
    completeWave(state, false);
  }
  state.work.restless.clear();
  state.work.restlessHandlers.clear();
  state.work.waves = 0;
  settleFlags(state);
}
/**
 * Let the layout follow the installed input. Its conditions read the form it found: the rows it added or moved where they
 * arrive, and what it wrote to addresses that are not live as it was written.
 */
function followInput(state: State): void {
  publishWave(state);
  const first = readFirstForm(state);
  evaluateStructure(state, first);
  const form =
    first ?? (state.work.parked.size > 0 ? copyForm(state) : undefined);
  // The rows of a list that is hidden when the input arrives keep every declared name for its field.
  divideLoaded(state, (id) => isHiddenRow(first?.view ?? state, id));
  applyStructure(state);
  if (first) dropHiddenCarried(state, first.view);
  completeWave(state, true, form);
}
/** Supply the fields that appeared, from the caller's values only in the first layout, and publish the result. */
function completeWave(state: State, isInput: boolean, form?: FormCopy): void {
  grantEntries(state, isInput, form);
  // A value for an address that stays hidden is void as a source; a caller's one stays with its object.
  state.work.parked.clear();
  state.work.writtenExtents.clear();
  publishWave(state);
}
