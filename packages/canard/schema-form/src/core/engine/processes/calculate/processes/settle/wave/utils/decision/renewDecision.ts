import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { THREW } from '../../../constants/threw';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Run a condition or a presentation rule when the facts it reads differ from those of its last decision.
 * @param state - The state; stores the facts, journaled. A throw keeps none, so the rule is stale until it returns.
 * @param id - A gate or flag occurrence with a compiled expression.
 * @param form - The form the rule reads.
 * @returns The raw result or THREW, or undefined when the last decision stands.
 */
export function renewDecision(
  state: State,
  id: number,
  form: FormReading = state,
): unknown {
  const graph = state.template[id];
  const local = state.local[id];
  const facts = graph.readConsumed![local](form, id, graph, local);
  const last = state.key[id];
  if (last && areSameFacts(facts, last)) return undefined;
  const result = graph.evaluate![local](state, id, facts, graph, local);
  if (result === THREW) state.pending.add(id);
  else state.pending.delete(id);
  journalWrite(state, state.key, id, last);
  state.key[id] = result === THREW ? undefined : facts;
  return result;
}
/** Compare facts element by element; the sign of a zero counts for a decision. */
function areSameFacts(
  left: readonly unknown[],
  right: readonly unknown[],
): boolean {
  return (
    left.length === right.length &&
    left.every((fact, index) => isDeepSame(fact, right[index], Object.is))
  );
}
