/**
 * Feedback waves one outer entry delivers, and observer calls (`onChange` and `onStateChange`, counted together in
 * `observerDepth`) it nests, before refusing more.
 * Delivery only: the reaction budgets inside a settlement are separate.
 */
export const FEEDBACK_LIMIT = 32;
