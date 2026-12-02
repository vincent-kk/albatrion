import type { BlueprintNode } from '../../../blueprint';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readFieldAtSlot } from './readFieldAtSlot';

/**
 * Read the strategy a write addresses and stores under at an aligned slot.
 * @param template - Authored binding, supplying the static strategy in public mode
 * @param source - Slot and its surviving kept source, if any
 * @param baseline - Starting solution, or the opening solution during distribution
 * @param useSelectedStrategy - Whether the form reads strategy from its solutions
 * @returns Live strategy, then kept strategy, else absence for a never-held slot
 */
export function readWriteStrategy(
  template: BlueprintNode,
  source: FieldSource,
  baseline: SolvedBaseline,
  useSelectedStrategy: boolean | undefined,
): BlueprintNode['strategy'] | undefined {
  return useSelectedStrategy
    ? (readFieldAtSlot(baseline, source)?.strategy ?? source.lastStrategy)
    : template.strategy;
}
