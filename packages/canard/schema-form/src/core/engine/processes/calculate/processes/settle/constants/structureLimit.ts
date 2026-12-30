/** Most fields a form may show at once; an input that needs more is discarded whole. */
export const STRUCTURE_LIMIT = 1_000_000;

/** Depth of the deepest field a recursive declaration may reach; an input that needs more is discarded whole. */
export const RECURSION_DEPTH_LIMIT = 512;

/**
 * Most occurrences one input may let recursions make where it gives no value (`countGrowth`). A definition that holds itself
 * twice doubles with each level, so it would run out of memory long before it is `RECURSION_DEPTH_LIMIT` deep.
 */
export const RECURSION_GROWTH_LIMIT = 500_000;

/** Occurrences a form may have before these are counted, so that no smaller form pays for it. */
export const RECURSION_GROWTH_START = 20_000;
