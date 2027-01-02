import type { PlacedStanding } from '../../../graph/types/relation';

/** Tell where a declaration stands from what a condition decided and what a selection chose. */
export const isPlacedStanding = (value: unknown): value is PlacedStanding =>
  typeof value === 'object' && value !== null && 'isSeveral' in value;
