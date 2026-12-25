import { isSameValueZero } from '@winglet/common-utils/lib';

import type { State } from '../../../../../structures/state/types/state';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { THREW } from '../../../constants/threw';
import { isRequest } from '../../../utils/equations/evaluate/isRequest';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { forgetObservation } from '../../../utils/queue/forgetObservation';
import { hasOwnReading } from './hasOwnReading';
import { tuplesAgree } from './tuplesAgree';

/**
 * Compare the facts a formula reads now with those it read last and run it when they differ. The first observation of a
 * field that has a value only remembers the facts: the value came with the field and stays until a fact changes.
 * @param state - The state at the start of a wave; stores the observation, journaled.
 * @param id - The field of a reached formula; one that is not live observes nothing.
 * @param requests - Gains the field and the value it asks for.
 * @returns Whether the observation changed.
 */
export function observeFormula(
  state: State,
  id: number,
  requests: [number, unknown][],
): boolean {
  const { retries } = state.work;
  const isRetry = retries.size > 0 && retries.delete(id);
  if (!state.live[id]) return false;
  const graph = state.template[id];
  const local = state.local[id];
  const slot = state.slot[id];
  if (graph.selectedRules?.has(local) && !hasActiveFormula(state, id))
    return forgetObservation(state, slot);
  const facts = graph.readConsumed![local](state, id, graph, local);
  const last = state.key[slot];
  if (!isRetry && last && tuplesAgree(facts, last, isSameValueZero))
    return false;
  journalWrite(state, 'key', slot);
  state.key[slot] = facts;
  state.work.restless.push(id);
  if (!isRetry && !last && hasOwnReading(state, id)) return true;
  const result = graph.evaluate![local](state, id, facts, graph, local);
  if (result === THREW) state.pending.add(id);
  else if (state.pending.size > 0) state.pending.delete(id);
  if (result !== THREW && isRequest(result)) requests.push([id, result]);
  return true;
}
