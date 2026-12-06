/**
 * The rank of the root reading, which has no parent position. Owned by the engine, never the package-wide
 * EMPTY_ARRAY, so that no internal reading shares an object with what a consumer receives (rule B1).
 */
export const EMPTY_ROOT_RANK: readonly number[] = Object.freeze([]);
