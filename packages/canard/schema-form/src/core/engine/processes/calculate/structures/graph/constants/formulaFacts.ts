/**
 * The facts of a formula, which are what a field remembers of it: one array that starts with what the values belong to. The
 * values of the arguments follow in the order of the expression, then those of the watched paths in the order of the list.
 */

/** Holds the authored expression, one object for every template that declares it. */
export const FACT_EXPRESSION = 0;

/** Holds the watched paths as written, one list for every template that declares them; undefined where there is no list. */
export const FACT_WATCH = 1;

/** Holds the operation in which the expression threw on these values, or `NEVER_THREW`. */
export const FACT_THREW_AT = 2;

/** Where the values start. */
export const FACT_VALUES = 3;

/** No operation has this number while a form settles. */
export const NEVER_THREW = 0;
