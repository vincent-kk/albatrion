import type {
  FieldNodeInputEmission,
  FieldNodeInputLifetime,
} from '../../../../../../structures/record';

/**
 * Remove an emission only while it is the one the input shows.
 * @param held - Ledger that may remember the emission.
 * @param emission - Exact emission to remove along with its lifetime cleanup.
 */
export function releaseHeldInputEmission<Self>(
  held:
    | Map<Self | FieldNodeInputLifetime, FieldNodeInputEmission<Self>>
    | undefined,
  emission: FieldNodeInputEmission<Self>,
): void {
  const key = emission.lifetime ?? emission.node;
  if (held?.get(key) !== emission) return;
  held.delete(key);
  if (emission.lifetime) emission.lifetime.releaseHeldEmission = undefined;
}
