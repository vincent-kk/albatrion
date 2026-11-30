import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { AutomaticWriteKind } from '../../../types/operation';

/**
 * Tell whether a default of this operation wrote the field or one of its ancestors.
 * @param path - Current pointer of the published field
 * @param automaticWrites - Pointers the operation's reactions wrote, with the reaction that wrote each last; absent
 * when no reaction write survived
 * @returns Whether a `default` write covers the field, which makes a misfit there a `fill`
 */
export const isDefaultFill = (
  path: string,
  automaticWrites: ReadonlyMap<string, AutomaticWriteKind> | undefined,
): boolean => {
  if (automaticWrites === undefined) return false;
  for (const [written, kind] of automaticWrites)
    if (
      kind === 'default' &&
      (path === written || isDescendantPath(path, written))
    )
      return true;
  return false;
};
