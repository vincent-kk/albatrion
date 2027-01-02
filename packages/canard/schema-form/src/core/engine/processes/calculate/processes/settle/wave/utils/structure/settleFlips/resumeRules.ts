import type { RuleMemory } from '../../../../../../structures/state/types/ruleMemory';
import type { State } from '../../../../../../structures/state/types/state';
import { journalWrite } from '../../../../utils/journal/journalWrite';

/**
 * Let the rules of a field go on from what they observed before its row moved. The memory names the declaration, so a formula
 * or a handler the new place declares elsewhere still sees the field anew. A place without such a rule keeps nothing, so the
 * rule of the old place sees the field as a new one when the row returns.
 * @param state - The state in the layout step; journals the memory.
 * @param id - The field, which shows at its new place.
 * @param memory - What the rules observed.
 */
export function resumeRules(
  state: State,
  id: number,
  { key, injectKey }: RuleMemory,
): void {
  const graph = state.template[id];
  const local = state.local[id];
  const slot = state.slot[id];
  if (key && graph.formula[local]) {
    journalWrite(state, 'key', slot);
    state.key[slot] = key;
  }
  if (injectKey && graph.injectionRules?.has(local)) {
    journalWrite(state, 'injectKey', slot);
    state.injectKey[slot] = injectKey;
  }
}
