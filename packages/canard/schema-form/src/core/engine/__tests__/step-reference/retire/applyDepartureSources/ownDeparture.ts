import type {
  DeclarationFailure,
  Field,
  InactiveResolver,
  State,
  Value,
} from '../../types';
import { resolveInactiveSource } from '../resolveInactiveSource';
import { shouldUnsetOnDeparture } from '../shouldUnsetOnDeparture';

/**
 * Resolve only settings selected for this field's previous lifetime.
 * @param before - Last committed settings and reads.
 * @param field - Departing occurrence.
 * @param listeners - Resolvers registered on this occurrence.
 * @param recordFailure - Receives source-control evaluation failures.
 * @returns A replacement or clear, null for an explicit keep, or undefined for inheritance.
 */
export function ownDeparture(
  before: State,
  field: Field,
  listeners: readonly InactiveResolver[] | undefined,
  recordFailure: (failure: DeclarationFailure) => void,
): { value: Value } | null | undefined {
  const facets = before.departureSettings?.get(field.slot.instance);
  if (!facets && !listeners?.length) return undefined;
  if (
    shouldUnsetOnDeparture(
      before,
      field,
      facets?.unsetOnInactive,
      recordFailure,
    )
  )
    return { value: undefined };
  const value = resolveInactiveSource(
    before,
    field,
    facets?.inactiveValue,
    facets?.inactiveValuePath,
    listeners,
    recordFailure,
  );
  if (value !== undefined) return { value };
  return facets ? null : undefined;
}
