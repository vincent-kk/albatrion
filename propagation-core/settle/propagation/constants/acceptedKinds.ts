/** Accepted-kind bit of a value field: accepts a string; the `K_*` bits combine in `Graph.accept`. */
export const K_STRING = 1;

/** Accepts a number. */
export const K_NUMBER = 2;

/** Accepts a boolean. */
export const K_BOOLEAN = 4;

/** Accepts `null`. */
export const K_NULL = 8;

/** Accepts an object. */
export const K_OBJECT = 16;

/** Accepts an array. */
export const K_ARRAY = 32;
