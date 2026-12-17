/**
 * Feedback waves one outer entry delivers and `onChange` calls it nests before refusing more.
 * Delivery only: the reaction budgets inside a settlement are separate (MODEL.md, The delivery).
 */
export const FEEDBACK_LIMIT = 32;
