import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import type { BoundGate } from '../../../../../structures/graph/types/selection';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { matchesGate } from '../../../../../structures/state/utils/selections/matchesGate';
import { isStale } from '../isStale';
import { store } from '../store';
import { verify } from '../verify';
import { readGuardFact } from './readGuardFact';
import { evaluateGuard } from './evaluateGuard';

/**
 * Evaluate an attached selection condition and propagate a changed decision (MODEL 208, 228).
 * @param state - The mounted state currently solving.
 * @param id - Instance occurrence of the condition.
 * @param gate - The compiled condition with attachment prerequisites.
 */
export function applySelectedGate(state: State, id: number, gate: BoundGate): void {
  const instance = state.instanceMap[id];
  if (!gate.prerequisites.every((coordinate) => matchesGate(state, instance, coordinate))) {
    if (state.key[id] !== undefined) journalWrite(state, state.key, id, state.key[id]);
    state.key[id] = undefined;
    publishDecision(state, id, undefined);
    verify(state, id);
    return;
  }
  const graph = state.template[id];
  const coordinate = state.local[id];
  const isGuard = GUARD_CONDITION_KEY in gate.input.condition;
  const consumed = isGuard ? gate.reads.map((read, index) => readGuardFact(state, instance, read, index, gate)) : graph.readConsumed![coordinate](state, id, graph, coordinate);
  if (!isStale(state, id, consumed)) {
    verify(state, id);
    return;
  }
  const raw = isGuard ? evaluateGuard(state, id, gate.input, consumed) : graph.evaluate![coordinate](state, id, consumed, graph, coordinate);
  store(state, id, consumed, raw);
  if (raw === THREW) {
    if (isGuard) state.pending.push(id);
    else verify(state, id);
  }
  publishDecision(state, id, typeof raw === 'boolean' ? raw : undefined);
}

/** Journal and send the decision only when it changed. */
function publishDecision(state: State, id: number, decision: boolean | undefined): void {
  if (state.solved[id] === decision) return;
  journalWrite(state, state.solved, id, state.solved[id]);
  state.solved[id] = decision;
  enqueueReaders(state, id);
}
