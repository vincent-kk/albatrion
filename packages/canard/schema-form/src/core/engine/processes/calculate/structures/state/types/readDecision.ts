/**
 * Reads what a condition decided or a selection chose, by occurrence. Readers that take one answer for the form as it was
 * before the open layout step; without one they answer for the form they are given.
 */
export type ReadDecision = (id: number) => unknown;
