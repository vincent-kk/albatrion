import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import { THREW } from '../../../constants/threw';
import type { Form } from '../../../../../structures/state/types/form';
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
 * @param form - The mounted form currently solving.
 * @param id - Instance occurrence of the condition.
 * @param gate - The compiled condition with attachment prerequisites.
 */
export function applySelectedGate(form: Form, id: number, gate: BoundGate): void {
  const instance = form.instanceMap[id];
  if (!gate.prerequisites.every((coordinate) => matchesGate(form, instance, coordinate))) {
    if (form.key[id] !== undefined) journalWrite(form, form.key, id, form.key[id]);
    form.key[id] = undefined;
    publishDecision(form, id, undefined);
    verify(form, id);
    return;
  }
  const graph = form.template[id];
  const coordinate = form.local[id];
  const isGuard = GUARD_CONDITION_KEY in gate.input.condition;
  const consumed = isGuard ? gate.reads.map((read, index) => readGuardFact(form, instance, read, index, gate)) : graph.readConsumed![coordinate](form, id, graph, coordinate);
  if (!isStale(form, id, consumed)) {
    verify(form, id);
    return;
  }
  const raw = isGuard ? evaluateGuard(form, id, gate.input, consumed) : graph.evaluate![coordinate](form, id, consumed, graph, coordinate);
  store(form, id, consumed, raw);
  if (raw === THREW) {
    if (isGuard) form.pending.push(id);
    else verify(form, id);
  }
  publishDecision(form, id, typeof raw === 'boolean' ? raw : undefined);
}

/** Journal and send the decision only when it changed. */
function publishDecision(form: Form, id: number, decision: boolean | undefined): void {
  if (form.solved[id] === decision) return;
  journalWrite(form, form.solved, id, form.solved[id]);
  form.solved[id] = decision;
  enqueueReaders(form, id);
}
