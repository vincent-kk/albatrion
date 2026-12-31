import { parsePointer } from '@/schema-form/helpers/jsonPointer';

import type { VerdictPlace } from '../../../../structures/record';
import { createVerdictPlace } from './createVerdictPlace';

/**
 * Find the place at an address, or make it with the missing ones above it.
 * @param root - The place of the form.
 * @param path - Data pointer.
 * @returns The place. An address that is no pointer gets a place that belongs to no node, so nobody shows its issues.
 */
export const openVerdictPlace = (
  root: VerdictPlace,
  path: string,
): VerdictPlace => {
  if (!path) return root;
  const { isAbsolute, segments } = parsePointer(path);
  if (!isAbsolute || segments.some((key) => typeof key !== 'string'))
    return createVerdictPlace(path);
  return segments
    .map(String)
    .reduce(
      (place, key) =>
        place.children.get(key) ?? createVerdictPlace(key, place),
      root,
    );
};
