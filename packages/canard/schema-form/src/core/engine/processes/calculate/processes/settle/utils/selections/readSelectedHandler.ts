import type { InjectionRule } from '../../../../structures/state/types/injectionState';
import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';

/**
 * Read the one handler a field runs: that of the last declaration by precedence among those that apply.
 * @param state - The mounted state and its current selections.
 * @param id - A field occurrence.
 * @returns The handler's rule, or undefined when no applied declaration has one.
 */
export function readSelectedHandler(
  state: State,
  id: number,
): InjectionRule | undefined {
  const rules = state.template[id].injectionRules?.get(state.local[id]);
  if (!rules) return undefined;
  const selected = readSelection(state, id);
  // Without a selection every declaration applies, and the rules stand in increasing precedence.
  return selected
    ? rules.find(({ contribution }) => contribution === selected.handler)
    : rules[rules.length - 1];
}
