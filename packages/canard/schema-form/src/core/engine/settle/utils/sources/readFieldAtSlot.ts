import type { FieldReading, SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';

/**
 * Read the occurrence live at an aligned storage slot.
 * @param baseline - Complete solution supplying liveness
 * @param source - Slot whose position is already bound in the current store
 * @returns Same-slot reading, if the solution holds one
 */
export function readFieldAtSlot(
  baseline: Pick<SolvedBaseline, 'fields' | 'instancesBySlot'>,
  source: FieldSource,
): FieldReading | undefined {
  const instance =
    baseline.instancesBySlot?.get(source.slot) ?? source.instance;
  const reading =
    instance === undefined ? undefined : baseline.fields.get(instance);
  return reading?.slot === source.slot ? reading : undefined;
}
