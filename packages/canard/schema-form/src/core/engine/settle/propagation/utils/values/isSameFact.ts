/**
 * Tell whether a fact is unchanged for staleness (MODEL 220: "the same object or the same primitive (`Object.is`)"):
 * the signs of zero differ and NaN is the same as NaN. It decides whether a formula's result, a solved leaf, a loop
 * member or a position cell changed, and the leaves of a staleness key; a caller's write is judged by `isSame` instead.
 * @param left - A fact.
 * @param right - The fact to compare with.
 * @returns True when the two are the same by `Object.is`.
 */
export function isSameFact(left: unknown, right: unknown): boolean {
  return Object.is(left, right);
}
