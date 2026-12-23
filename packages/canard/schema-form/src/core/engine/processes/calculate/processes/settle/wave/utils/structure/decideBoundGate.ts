import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { BoundGate } from '../../../../../structures/graph/types/selection';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { matchesGate } from '../../../../../structures/state/utils/selections/matchesGate';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { THREW } from '../../../constants/threw';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { evaluateGuard } from './selection/evaluateGuard';
import { readGuardFact } from './selection/readGuardFact';

/**
 * Decide a condition that applies contributions, once the conditions around it hold. Without them it has no decision.
 * @param state - The state; journals the facts and the decision and queues the conditions that depend on it.
 * @param id - The condition's occurrence.
 * @param gate - The compiled condition with its prerequisites.
 * @param form - The form the condition reads.
 */
export function decideBoundGate(
  state: State,
  id: number,
  gate: BoundGate,
  form: FormReading,
): void {
  const instance = state.instanceMap[id];
  if (
    !gate.prerequisites.every((coordinate) =>
      matchesGate(state, instance, coordinate),
    )
  ) {
    keepFacts(state, id, undefined);
    return publishDecision(state, id, undefined);
  }
  const graph = state.template[id];
  const local = state.local[id];
  const isGuard = GUARD_CONDITION_KEY in gate.input.condition;
  const facts = isGuard
    ? gate.reads.map((read, index) =>
        readGuardFact(form, instance, read, index, gate),
      )
    : graph.readConsumed![local](form, id, graph, local);
  const last = state.key[id];
  if (last && isDeepSame(facts, last, Object.is)) return;
  const result = isGuard
    ? evaluateGuard(state, id, gate.input, facts)
    : graph.evaluate![local](state, id, facts, graph, local);
  if (result === THREW && isGuard) state.pending.add(id);
  else state.pending.delete(id);
  keepFacts(state, id, result === THREW ? undefined : facts);
  publishDecision(state, id, typeof result === 'boolean' ? result : undefined);
}
/** Store the facts of the decision, or none when it cannot be reused. */
function keepFacts(
  state: State,
  id: number,
  facts: unknown[] | undefined,
): void {
  if (state.key[id] === facts) return;
  journalWrite(state, state.key, id, state.key[id]);
  state.key[id] = facts;
}
/** Journal and send the decision only when it changed. */
function publishDecision(
  state: State,
  id: number,
  decision: boolean | undefined,
): void {
  if (state.solved[id] === decision) return;
  journalWrite(state, state.solved, id, state.solved[id]);
  state.solved[id] = decision;
  state.work.restless.add(id);
  enqueueReaders(state, id);
}
