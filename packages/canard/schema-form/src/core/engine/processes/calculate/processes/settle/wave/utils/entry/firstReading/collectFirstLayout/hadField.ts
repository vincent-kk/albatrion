import type { State } from '../../../../../../../structures/state/types/state';
import type { Arrival } from '../types/arrival';
import { wasShown } from './wasShown';

/**
 * Tell whether an address had a field before the input, of whatever type.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - A coordinate at the address.
 * @returns Whether the address keeps the declarations selected there.
 */
export function hadField(
  state: State,
  arrival: Arrival,
  local: number,
): boolean {
  const plan = state.selectionAt[state.instanceMap[arrival.root][local]];
  return (plan?.twins ?? [local]).some((twin) =>
    wasShown(state, arrival, twin),
  );
}
