/**
 * Reads what a condition decided or a selection chose, by occurrence, or undefined where it has none. Which decision that
 * is, the one now, the one before the open layout step or the one a row finds where it arrives, is up to whoever passes it.
 */
export type ReadDecision = (id: number) => unknown;
