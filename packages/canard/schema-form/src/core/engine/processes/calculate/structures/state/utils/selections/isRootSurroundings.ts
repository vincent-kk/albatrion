import type { RootSurroundings } from '../../../graph/types/graphAdmission';

/** Tell where the declarations around the root of a template stand from what a condition decided and what a selection chose. */
export const isRootSurroundings = (value: unknown): value is RootSurroundings =>
  value instanceof Map;
