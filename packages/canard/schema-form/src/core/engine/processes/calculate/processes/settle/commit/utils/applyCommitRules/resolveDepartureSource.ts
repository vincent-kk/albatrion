import type { State } from '../../../../../structures/state/types/state';
import { findDepartureOwner } from './findDepartureOwner';
import { readDepartureSource } from './readDepartureSource';
import { readExit } from './readExit';

/**
 * Decide the replacement portion for an eligible departure, including a registered resolver's override.
 * @param state - The settled state before publication.
 * @param id - Eligible departing occurrence.
 * @param base - Operation stamp of the preceding commit.
 * @param replacements - Resolver results already computed for departing ancestors.
 * @returns A replacement, possibly undefined for a clear, or absence to keep the stored source.
 */
export function resolveDepartureSource(
  state: State, id: number, base: number, replacements: Map<number, unknown> | undefined,
): { value: unknown } | undefined {
  if (replacements && readExit(state, id).unset !== true) {
    const value = state.departureCallbacks?.resolve(id);
    if (value !== undefined) replacements.set(id, value);
  }
  const path: string[] = [];
  const owner = findDepartureOwner(state, id, base, path, replacements);
  const exit = readExit(state, owner);
  if (exit.unset !== true && exit.inactiveValue === undefined && !replacements?.has(owner)) return undefined;
  return { value: readDepartureSource(state, owner, path, replacements) };
}
