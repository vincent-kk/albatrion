/**
 * The address a = /A_1/k_1/π_1/…/A_m/k_m/π_m of a position cell (rule P1a), compiled: level j reads position k_j of
 * the array I_j and descends the names π_j in the template that position selects; π_j (j < m) ends at I_{j+1} and
 * π_m at the target q, a declared scalar leaf.
 */
export interface PositionAddress<T> {
  /** I_1: the array occurrence of the cell's own graph that level 1 reads. */
  readonly array: number;
  /** k_1..k_m. */
  readonly positions: readonly number[];
  /** π_1..π_m: the names descended below each position. */
  readonly steps: readonly (readonly string[])[];
  /** The template each position selects (a prefix template inside a tuple's prefix, else the item template). */
  readonly templates: readonly T[];
  /**
   * Present when the target is an item of an array that can trim its output: the cell then reads its position in that
   * output, which a later item can take away or give back.
   */
  readonly trims?: true;
}
