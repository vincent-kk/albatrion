import type { SolvedView } from '../../../types/solvedState';

/**
 * Supply unused solved channels with empty observations for a target-specific guard.
 * @param channels - Every reading used by the reaction behavior under test.
 * @returns A complete solution with just the declared live readings.
 */
export function makeReactionView(
  channels: Partial<SolvedView> = {},
): SolvedView {
  return {
    fields: new Map(),
    context: {},
    output: undefined,
    defaultPlaces: [],
    latentDefaultPlaces: [],
    defaultDependencies: [],
    injects: [],
    resetInteraction: [],
    ...channels,
  };
}
