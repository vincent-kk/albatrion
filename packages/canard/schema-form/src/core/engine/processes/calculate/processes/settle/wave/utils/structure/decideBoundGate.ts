import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { BoundGate } from '../../../../../structures/graph/types/selection';
import type { State } from '../../../../../structures/state/types/state';
import { matchesGate } from '../../../../../structures/state/utils/selections/matchesGate';
import { THREW } from '../../../constants/threw';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { keepPending } from '../decision/keepPending';
import { tuplesAgree } from '../decision/tuplesAgree';
import { publishDecision } from './publishDecision';
import { evaluateGuard } from './selection/evaluateGuard';

/**
 * Decide a condition that applies contributions, once the conditions around it hold. Without them it has no decision.
 * @param state - The state; journals the facts and the decision and queues the conditions that depend on it.
 * @param id - The condition's occurrence.
 * @param gate - The compiled condition with its prerequisites.
 */
export function decideBoundGate(
  state: State,
  id: number,
  gate: BoundGate,
): void {
  const instance = state.instanceMap[id];
  if (
    !gate.prerequisites.every((coordinate) =>
      matchesGate(state, instance, coordinate),
    )
  ) {
    keepFacts(state, id, undefined);
    return publishOwn(state, id, undefined);
  }
  const graph = state.template[id];
  const local = state.local[id];
  const facts = graph.readConsumed![local](state.snapshot, id, graph, local);
  const last = state.key[id];
  if (last && tuplesAgree(state.work, facts, last, Object.is)) return;
  const result = keepPending(
    state,
    id,
    GUARD_CONDITION_KEY in gate.input.condition
      ? evaluateGuard(state, id, gate.input, facts)
      : graph.evaluate![local](state, id, facts, graph, local),
  );
  keepFacts(state, id, result === THREW ? undefined : facts);
  publishOwn(state, id, typeof result === 'boolean' ? result : undefined);
}
/** Publish the decision of a condition and note a change for the report of a cycle. */
function publishOwn(
  state: State,
  id: number,
  decision: boolean | undefined,
): void {
  if (state.solved[id] !== decision) state.work.restless.push(id);
  publishDecision(state, id, decision);
}
/** Store the facts of the decision, or none when it cannot be reused. */
function keepFacts(
  state: State,
  id: number,
  facts: unknown[] | undefined,
): void {
  if (state.key[id] === facts) return;
  journalWrite(state, 'key', id);
  state.key[id] = facts;
}
