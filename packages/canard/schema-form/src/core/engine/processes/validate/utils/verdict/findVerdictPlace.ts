import { parsePointer } from '@/schema-form/helpers/jsonPointer';

import type { VerdictPlace } from '../../../../structures/record';

/**
 * Find the place at an address.
 * @param root - The place of the form.
 * @param path - Data pointer.
 * @returns The place, or undefined where the form keeps nothing.
 */
export const findVerdictPlace = (
  root: VerdictPlace,
  path: string,
): VerdictPlace | undefined => {
  let place: VerdictPlace | undefined = root;
  if (path)
    for (const key of parsePointer(path).segments)
      place = place?.children.get(String(key));
  return place;
};
