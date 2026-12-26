import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import { formatPath } from '../../../../../structures/state/utils/address/formatPath';

/**
 * Tell whether a handler installed a source at this address or at an enclosing address.
 * @param writes - Canonical pointers of surviving handler writes.
 * @param segments - The lifetime's current address.
 * @returns Whether the source carries automatic attribution.
 */
export function coversInjectionSource(
  writes: ReadonlySet<string>,
  segments: readonly (string | number)[],
): boolean {
  const path = formatPath(segments);
  for (let end = path.length; end >= 0; end = readParentPointerEnd(path, end))
    if (writes.has(path.slice(0, end))) return true;
  return false;
}
