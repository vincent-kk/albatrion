/** Returns an intrinsic accessor that accepts an explicit receiver. */
export function takeGetter(prototype: object, key: PropertyKey): () => unknown {
  const getter = Object.getOwnPropertyDescriptor(prototype, key)?.get;
  if (!getter) throw new TypeError(`Missing intrinsic: ${String(key)}`);
  return getter;
}
