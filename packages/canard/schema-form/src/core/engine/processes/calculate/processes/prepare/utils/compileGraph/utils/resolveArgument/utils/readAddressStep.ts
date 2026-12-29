/**
 * Normalize the spelling shared by declared array paths, cell addresses and relative route keys.
 * @param step - A field name or a numeric coordinate from a graph input.
 * @returns A safe nonnegative position for a canonical decimal spelling, otherwise the original name.
 */
export function readAddressStep(step: string | number): string | number {
  const index = Number(step);
  return Number.isSafeInteger(index) &&
    index >= 0 &&
    String(index) === String(step)
    ? index
    : String(step);
}
