import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import { type CoveredNames, coverAddress } from './listEffective/coverAddress';

/**
 * List the writes that a later one at or above their address does not replace. The others have no effect, so nothing has
 * to be compared for them.
 * @param writes - The writes of a wave that found their place.
 * @returns The effective ones, in the same order.
 */
export function listEffective(
  writes: readonly InjectionWrite[],
): InjectionWrite[] {
  const later: CoveredNames = { below: new Map(), isWritten: false };
  return [...writes]
    .reverse()
    .filter(({ path, below }) => coverAddress(later, [...path, ...below]))
    .reverse();
}
