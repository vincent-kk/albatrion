import type { BlueprintNode } from '../../../blueprint';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readFieldAtSlot } from './readFieldAtSlot';

/**
 * Read the strategy a write addresses and stores under at an aligned slot.
 * @param source - Slot and its surviving kept source, if any
 * @param baseline - Starting solution, or the opening solution during distribution
 * @param layouts - Authored candidates that may supply this aligned binding
 * @returns Live or kept strategy, then a terminal proof shared by all candidates
 */
export function readWriteStrategy(
  source: FieldSource,
  baseline: SolvedBaseline,
  layouts: readonly BlueprintNode[] = [],
): BlueprintNode['strategy'] | undefined {
  const strategy =
    readFieldAtSlot(baseline, source)?.strategy ?? source.lastStrategy;
  if (strategy !== undefined) return strategy;
  const hasGuaranteedVote =
    layouts.length > 0 &&
    layouts.every(
      ({ strategyCapability }) =>
        strategyCapability.kind === 'terminal' &&
        (!strategyCapability.requiresSoleLayout || layouts.length === 1),
    );
  return hasGuaranteedVote ? 'terminal' : undefined;
}
