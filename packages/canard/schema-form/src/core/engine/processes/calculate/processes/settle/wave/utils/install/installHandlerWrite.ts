import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { MISSING_POSITION, NOTHING_WRITTEN } from '../../constants/unwritten';
import { followInjectionPath } from '../request/followInjectionPath';
import { reportMissingTarget } from '../request/reportMissingTarget';
import { installBelow } from './installBelow';
import { installInWaiting } from './installInWaiting';
import { installWhole } from './installWhole';
import { protectValue } from './protectValue';
import { reachTarget } from './reachTarget';

/**
 * Install one handler write at the field its address reaches, or below it inside the value the field holds. A write to
 * a position its list does not have is void and reported; protected values stay.
 * @param state - The state in the reaction phase; journals the sources and lists an effective write.
 * @param write - The write; its address was followed in the form the wave started with.
 */
export function installHandlerWrite(state: State, write: InjectionWrite): void {
  const { owner, value } = write;
  const { path, below } = state.graph.hasSourceDependentLayout
    ? (followInjectionPath(state, [
        ...write.path.map(String),
        ...write.below,
      ]) ?? write)
    : write;
  const written = installAlong(state, path, below, value);
  if (written === MISSING_POSITION) return reportMissingTarget(state, write);
  if (written === NOTHING_WRITTEN) return;
  state.injections!.applied.push({
    path: [...path, ...below.slice(0, written)],
    owner,
  });
  if (state.instrument) state.instrument.injected++;
}
/** Write at the end of an address, and tell how many names below the field took part or why nothing was written. */
function installAlong(
  state: State,
  path: InjectionWrite['path'],
  below: InjectionWrite['below'],
  value: unknown,
): number {
  const waiting = installInWaiting(state, path, below, value);
  if (waiting !== undefined) return waiting;
  const target = reachTarget(state, path);
  if (target < 0) return target;
  if (below.length > 0) return installBelow(state, target, below, value);
  return installWhole(state, target, protectValue(state, target, value))
    ? 0
    : NOTHING_WRITTEN;
}
