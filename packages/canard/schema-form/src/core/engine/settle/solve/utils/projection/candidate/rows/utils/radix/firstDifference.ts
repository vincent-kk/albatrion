/**
 * Locate the first distinguishing bit of two UTF-16 keys.
 * @param left - First exact key
 * @param right - A different exact key
 * @returns The bit where the routes diverge.
 */
export function firstDifference(left: string, right: string): number {
  let unit = 0;
  while (unit < left.length && unit < right.length &&
    left.charCodeAt(unit) === right.charCodeAt(unit)) unit++;
  const leftDigit = unit === left.length ? 0 : left.charCodeAt(unit) + 1;
  const rightDigit = unit === right.length ? 0 : right.charCodeAt(unit) + 1;
  return unit * 17 + Math.clz32(leftDigit ^ rightDigit) - 15;
}
