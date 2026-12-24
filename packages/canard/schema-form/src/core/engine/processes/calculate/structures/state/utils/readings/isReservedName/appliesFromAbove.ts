import type { SelectionContribution } from '../../../../graph/types/selection';
import type { FormReading } from '../../../types/formReading';
import { findLiveTwin } from '../../selections/findLiveTwin';
import { matchesGate } from '../../selections/matchesGate';
import { isOwnCondition } from '../isOwnCondition';

/**
 * Tell whether every condition of a contribution lets it offer a name of an object, shown or hidden. A condition placed at a live
 * field has to hold. One placed at a hidden object is not decided: an `active` then hides the fields without giving their
 * names away, a branch the data chooses offers none until it is chosen.
 * @param state - The state; reads the decided conditions.
 * @param child - The first occurrence at the name.
 * @param contribution - A contribution at the name.
 * @param isReadHidden - Tells a hidden host whose conditions count by their decision all the same.
 * @returns Whether the contribution offers the name.
 */
export function appliesFromAbove(
  state: FormReading,
  child: number,
  { guards }: SelectionContribution,
  isReadHidden: (host: number) => boolean = () => false,
): boolean {
  const instance = state.instanceMap[child];
  return guards.every((guard) => {
    const gate = instance[guard.occurrence];
    if (showsHiddenParent(state, child, gate)) return true;
    const bound = state.template[gate].boundGates?.get(state.local[gate]);
    if (!bound) return matchesGate(state, instance, guard);
    const host = state.instanceMap[gate][bound.host];
    return findLiveTwin(state, host) >= 0 || isReadHidden(host)
      ? matchesGate(state, instance, guard)
      : 'expression' in bound.input.condition;
  });
}
/** Tell whether a condition only shows one of the hidden objects around the name, which offers its names regardless. */
function showsHiddenParent(
  state: FormReading,
  child: number,
  gate: number,
): boolean {
  for (
    let up = state.parent[child];
    up >= 0 && !state.live[up];
    up = state.parent[up]
  )
    if (isOwnCondition(state, up, gate)) return true;
  return false;
}
