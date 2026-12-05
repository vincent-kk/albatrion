/**
 * Observe the public slot queries of a versioned directory.
 * @param owner - The solved or published record holding the lookup
 * @param lookup - The value of its instancesBySlot property
 * @param slots - Run-owned domain of every slot reached by the observer
 * @returns A lookup bound to the captured directory, or undefined if absent
 */
export function readReplaySlots(owner: object, lookup: unknown, slots: Set<string>) {
  if (!lookup || typeof lookup !== 'object') return undefined;
  const get = Reflect.get(lookup, 'get');
  const fields = Reflect.get(owner, 'fields');
  if (typeof get !== 'function' || !(fields instanceof Map)) return undefined;
  for (const field of fields.values())
    if (typeof field.slot === 'string') slots.add(field.slot);
  const latent = Reflect.get(owner, 'latentDefaultPlaces');
  if (Array.isArray(latent))
    for (const place of latent)
      if (typeof place.slot === 'string') slots.add(place.slot);
  const checkpoint = Reflect.get(fields, 'checkpoint');
  const layout = checkpoint && Reflect.get(checkpoint, 'slots');
  if (layout instanceof Map)
    for (const slot of layout.keys())
      if (typeof slot === 'string') slots.add(slot);
  slots.add('missing replay slot');
  return (slot: string): unknown => get.call(lookup, slot);
}
