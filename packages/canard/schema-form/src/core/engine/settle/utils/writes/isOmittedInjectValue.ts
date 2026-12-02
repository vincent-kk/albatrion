/**
 * Identify a handler's omitted value at either an entry or an expanded group member.
 * @param value - Value supplied by the injection
 * @returns Whether the injection supplies no write at that address
 */
export function isOmittedInjectValue(value: unknown): value is undefined {
  return value === undefined;
}
