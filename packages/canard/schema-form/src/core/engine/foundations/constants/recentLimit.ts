/**
 * How many different selections of one address, and how many results of their merge, are kept for certain; at most twice as many
 * are held. Rows of one list share an address, so it lies above the combinations that the rows of a long list have together: with
 * fewer, a condition that turns all of them selects and merges each one again.
 */
export const RECENT_LIMIT = 512;
