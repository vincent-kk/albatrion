/**
 * Tell whether a formula's result asks for a write. `undefined` states no value, and `NaN` is what arithmetic on a
 * missing or unreadable operand gives, so neither says what the target should hold: the target keeps its value.
 * @param result - What a derived formula returned.
 * @returns False when the target keeps what it holds.
 */
export const isRequest = (result: unknown): boolean =>
  result !== undefined && !Number.isNaN(result);
