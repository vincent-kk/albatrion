import type { InjectionRule } from '../../../../structures/state/types/injectionState';
import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';

/**
 * Read the one handler a field runs: the last by precedence among the declarations applied to it.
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
  const applied = readSelection(state, id)?.selections;
  for (let index = rules.length - 1; index >= 0; index--)
    if (!applied || applied.includes(rules[index].contribution))
      return rules[index];
  return undefined;
}
