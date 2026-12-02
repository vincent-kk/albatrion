import type { BlueprintNode } from '../../../blueprint';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readFieldAtSlot } from './readFieldAtSlot';

/**
 * Read the strategy a write addresses and stores under at an aligned slot.
 * @param source - Slot and its surviving kept source, if any
 * @param baseline - Starting solution, or the opening solution during distribution
 * @returns Live strategy, then kept strategy, else absence for a never-held slot
 */
export function readWriteStrategy(
  source: FieldSource,
  baseline: SolvedBaseline,
): BlueprintNode['strategy'] | undefined {
  return readFieldAtSlot(baseline, source)?.strategy ?? source.lastStrategy;
}
