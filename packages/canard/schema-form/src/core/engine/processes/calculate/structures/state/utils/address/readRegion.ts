import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';

/**
 * Read the instance below an opened recursive property.
 * @param state - The form.
 * @param id - Any occurrence.
 * @returns The instance of the region, or undefined where the fields below belong to the instance that holds the occurrence.
 */
export function readRegion(
  state: Pick<FormReading, 'contentMap' | 'instanceMap'>,
  id: number,
): InstanceMap | undefined {
  const contents = state.contentMap[id];
  return contents === state.instanceMap[id] ? undefined : contents;
}
