/**
 * Generate deterministic shuffled orders independent of form semantics.
 * @param seed - Biases the interpreter's permitted scheduling choices.
 * @returns A fresh Fisher–Yates shuffle over each supplied list.
 */
export function permutation(seed: number): <T>(elements: readonly T[]) => T[] {
  let entropy = Math.imul(seed + 1, 0x9e3779b9) >>> 0;
  return function shuffle<T>(elements: readonly T[]): T[] {
    const result = [...elements];
    for (let index = result.length - 1; index > 0; index--) {
      entropy = (Math.imul(1664525, entropy) + 1013904223) >>> 0;
      const other = Math.floor((entropy / 0x100000000) * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  };
}
