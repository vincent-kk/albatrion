import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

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
  for (
    let prefix = formatPath(segments);
    ;
    prefix = prefix.slice(0, prefix.lastIndexOf($.Separator))
  ) {
    if (writes.has(prefix)) return true;
    if (prefix === $.Root) return false;
  }
}
