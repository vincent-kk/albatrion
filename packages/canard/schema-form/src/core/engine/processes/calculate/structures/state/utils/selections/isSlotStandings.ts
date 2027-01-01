import type { SlotStandings } from '../../../graph/types/graphAdmission';

/** Tell where the declarations of an address stand from what a condition decided and what a selection chose. */
export const isSlotStandings = (value: unknown): value is SlotStandings =>
  value instanceof Map;
