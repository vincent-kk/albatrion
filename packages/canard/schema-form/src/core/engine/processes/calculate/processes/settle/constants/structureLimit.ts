/** Most fields a form may show at once; an input that needs more is discarded whole. */
export const STRUCTURE_LIMIT = 1_000_000;

/** Depth of the deepest field a recursive declaration may reach; an input that needs more is discarded whole. */
export const RECURSION_DEPTH_LIMIT = 512;
