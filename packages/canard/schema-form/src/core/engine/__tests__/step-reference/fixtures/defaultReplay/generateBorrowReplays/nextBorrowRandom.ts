/**
 * Create a 32-bit linear congruential generator for reproducible replay inputs.
 * @param seed - Nonnegative integer to fold into the generator's 32-bit state
 * @returns A function that advances and returns the unsigned state
 */
export function nextBorrowRandom(seed: number): () => number {
  let state = (seed ^ Math.floor(seed / 0x1_0000_0000)) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state;
  };
}
