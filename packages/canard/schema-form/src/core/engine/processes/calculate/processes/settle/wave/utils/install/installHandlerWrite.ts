import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { hasValuelessParent } from '../../../../../structures/state/utils/readings/hasValuelessParent';
import { isMisfit } from '../../../../../structures/state/utils/readings/isMisfit';
import { isOwnValue } from '../../../../../structures/state/utils/readings/isOwnValue';
import { installAt } from '../../../utils/install/installAt';
import { followInjectionPath } from '../request/followInjectionPath';
import { protectValue } from './protectValue';
import { reachTarget } from './reachTarget';

/**
 * Install one handler write. A write past the end of an array is void, one to a hidden address waits for the layout
 * step, protected values stay, and a write that leaves the field's own value as it is does nothing, unless it names a field of
 * an object without a value.
 * @param state - The state in the reaction phase; journals the sources and lists an effective write.
 * @param write - The write; its address was offered by some declaration as the wave started.
 */
export function installHandlerWrite(
  state: State,
  { path, value, owner }: InjectionWrite,
): void {
  const route = state.graph.hasSourceDependentLayout
    ? followInjectionPath(state, path.map(String), path)?.path
    : path;
  const target = route && reachTarget(state, route);
  if (route === undefined || target === undefined) return;
  if (!state.live[target]) return installAt(state, target, value, 'rule');
  const next = protectValue(state, target, value);
  if (
    isOwnValue(state, target, next) &&
    !isMisfit(state, target) &&
    !(next === undefined && hasValuelessParent(state, target))
  )
    return;
  installAt(state, target, next, 'rule');
  state.injections!.applied.push({ path: route, owner });
  if (state.instrument) state.instrument.injected++;
}
