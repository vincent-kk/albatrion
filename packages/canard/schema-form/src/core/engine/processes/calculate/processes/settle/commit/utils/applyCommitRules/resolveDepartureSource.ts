import type { Form } from '../../../../../structures/state/types/form';
import { findDepartureOwner } from './findDepartureOwner';
import { readDepartureSource } from './readDepartureSource';
import { readExit } from './readExit';

/**
 * Decide the replacement portion for an eligible departure, including a registered resolver's override.
 * @param form - The settled form before publication.
 * @param id - Eligible departing occurrence.
 * @param base - Operation stamp of the preceding commit.
 * @param replacements - Resolver results already computed for departing ancestors.
 * @returns A replacement, possibly undefined for a clear, or absence to keep the stored source.
 */
export function resolveDepartureSource(
  form: Form, id: number, base: number, replacements: Map<number, unknown> | undefined,
): { value: unknown } | undefined {
  if (replacements && readExit(form, id).unset !== true) {
    const value = form.departureCallbacks?.resolve(id);
    if (value !== undefined) replacements.set(id, value);
  }
  const path: string[] = [];
  const owner = findDepartureOwner(form, id, base, path, replacements);
  const exit = readExit(form, owner);
  if (exit.unset !== true && exit.inactiveValue === undefined && !replacements?.has(owner)) return undefined;
  return { value: readDepartureSource(form, owner, path, replacements) };
}
