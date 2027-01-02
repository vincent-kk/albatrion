import type { State } from '../../../../../../../structures/state/types/state';
import { readFormerLayout } from '../readFormerLayout';
import type { Arrival } from '../types/arrival';

/**
 * Tell whether an address had a field before the input, of whatever type.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - A coordinate at the address. The first one of a region stands for its property, whose types the instance
 *   around it holds.
 * @returns Whether the address keeps the declarations selected there.
 */
export function hadField(
  state: State,
  { former }: Arrival,
  local: number,
): boolean {
  const id = former?.[local];
  if (id === undefined) return false;
  const map = state.instanceMap[id];
  const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
  return twins.some((twin) => readFormerLayout(state, map[twin]) === true);
}
