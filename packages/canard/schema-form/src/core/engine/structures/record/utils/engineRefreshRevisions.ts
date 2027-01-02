/**
 * Publication request counts for branch records that can draw children.
 * Caller refresh commands advance only the public event ledger.
 */
export const engineRefreshRevisions = new WeakMap<object, number>();
