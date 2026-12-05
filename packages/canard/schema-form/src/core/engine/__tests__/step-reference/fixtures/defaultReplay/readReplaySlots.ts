/**
 * Observe the public slot queries of a versioned directory.
 * @param owner - The solved or published record holding the lookup
 * @param lookup - The value of its instancesBySlot property
 * @returns Ordered lookup results, or undefined if there is no directory
 */
export function readReplaySlots(owner: object, lookup: unknown) {
  if (!lookup || typeof lookup !== 'object') return undefined;
  const get = Reflect.get(lookup, 'get');
  const fields = Reflect.get(owner, 'fields');
  if (typeof get !== 'function' || !(fields instanceof Map)) return undefined;
  const slots = new Set<string>();
  for (const field of fields.values())
    if (typeof field.slot === 'string') slots.add(field.slot);
  const latent = Reflect.get(owner, 'latentDefaultPlaces');
  if (Array.isArray(latent))
    for (const place of latent)
      if (typeof place.slot === 'string') slots.add(place.slot);
  slots.add('missing replay slot');
  return [...slots].map((slot) => [slot, get.call(lookup, slot)]);
}
