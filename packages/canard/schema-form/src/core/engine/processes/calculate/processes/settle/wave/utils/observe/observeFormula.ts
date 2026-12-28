import { isSameValueZero } from '@winglet/common-utils/lib';

import type { State } from '../../../../../structures/state/types/state';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { THREW } from '../../../constants/threw';
import { isRequest } from '../../../utils/equations/evaluate/isRequest';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { forgetObservation } from '../../../utils/queue/forgetObservation';
import { keepPending } from '../decision/keepPending';
import { tuplesAgree } from '../decision/tuplesAgree';
import { hasOwnReading } from './hasOwnReading';

/** What the formulas of a wave found so far. */
export interface FormulaWave {
  /** The fields whose formula gave a value, each with it. */
  readonly derived: [id: number, value: unknown][];
  /** Whether some observation changed. */
  hasChanged: boolean;
}

/**
 * Compare the facts a formula reads now with those it read last and run it when they differ. The first observation of a
 * field that has a value only remembers the facts: the value came with the field and stays until a fact changes.
 * @param state - The state at the start of a wave; stores the observation, journaled.
 * @param id - The field of a reached formula; one that is not live observes nothing.
 * @param wave - Gains the field and the value it asks for, and notes a changed observation.
 */
export function observeFormula(
  state: State,
  id: number,
  wave: FormulaWave,
): void {
  const isRetry = state.work.retries.delete(id);
  if (!state.live[id]) return;
  const graph = state.template[id];
  const local = state.local[id];
  const slot = state.slot[id];
  if (graph.selectedRules?.has(local) && !hasActiveFormula(state, id)) {
    if (forgetObservation(state, slot)) wave.hasChanged = true;
    return;
  }
  const facts = graph.readConsumed![local](state, id, graph, local);
  const last = state.key[slot];
  if (
    !isRetry &&
    last &&
    last[0] === facts[0] &&
    tuplesAgree(state.work, facts, last, isSameValueZero, 1)
  )
    return;
  journalWrite(state, 'key', slot);
  state.key[slot] = facts;
  state.work.restless.push(id);
  wave.hasChanged = true;
  if (!isRetry && !last && hasOwnReading(state, id)) return;
  const result = keepPending(
    state,
    id,
    graph.evaluate![local](state, id, facts, graph, local),
  );
  if (result !== THREW && isRequest(result)) wave.derived.push([id, result]);
}
