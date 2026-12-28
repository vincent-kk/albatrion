/**
 * Copy a container's twin into the object `solved` publishes, so the twin itself never reaches a consumer and a
 * consumer's edit of the published object never reaches the twin.
 * @param twin - A twin from `repairOutput`: an array or a plain object the engine built.
 * @returns A new array with the same elements, or a new object with the same own enumerable keys in the same order (a
 *   spread defines own data properties, `__proto__` included).
 */
export function copyTwin(twin: Record<string, unknown> | unknown[]): Record<string, unknown> | unknown[] {
  return Array.isArray(twin) ? twin.slice() : { ...twin };
}
