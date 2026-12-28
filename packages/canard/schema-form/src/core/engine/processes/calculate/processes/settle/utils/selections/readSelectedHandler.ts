import type { InjectionRule } from '../../../../structures/state/types/injectionState';
import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { findAppliedHandler } from './findAppliedHandler';

/**
 * Read the handler a field runs under its current selection.
 * @param state - The mounted state and its current selections.
 * @param id - A field occurrence.
 * @returns The handler's rule, or undefined when no applied declaration has one.
 */
export function readSelectedHandler(
  state: State,
  id: number,
): InjectionRule | undefined {
  const rules = state.template[id].injectionRules?.get(state.local[id]);
  return rules && findAppliedHandler(rules, readSelection(state, id)?.selections);
}
