import type { FormReading } from '../../types/formReading';

/**
 * Tell a recursive property that has no fields yet, because nothing opened it.
 * @param state - The form.
 * @param id - Any occurrence.
 */
export function isClosedRegion(
  {
    contentMap,
    instanceMap,
    template,
    local,
  }: Pick<FormReading, 'contentMap' | 'instanceMap' | 'template' | 'local'>,
  id: number,
): boolean {
  return (
    contentMap[id] === instanceMap[id] &&
    template[id].propertyRegions?.has(local[id]) === true
  );
}
