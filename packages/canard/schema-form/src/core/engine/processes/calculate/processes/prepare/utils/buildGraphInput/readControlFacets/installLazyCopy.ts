/**
 * Materialize a private, writable member of what a handler gets when it is first read or replaced.
 * @param context - The context of the handler, or a schema in it.
 * @param key - The member.
 * @param copy - Copies it from the frozen observation.
 */
export function installLazyCopy(context: object, key: string, copy: () => unknown): void {
  const replace = (value: unknown) => {
    Object.defineProperty(context, key, { value, enumerable: true, writable: true, configurable: true });
    return value;
  };
  Object.defineProperty(context, key, { get: () => replace(copy()), set: replace, enumerable: true, configurable: true });
}
