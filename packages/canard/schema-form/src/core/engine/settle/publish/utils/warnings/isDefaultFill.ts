import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { AutomaticWriteKind } from '../../../types/operation';

/**
 * Tell whether the last reaction write of this operation covering the field, at its address or an ancestor's, is a
 * default: a later write decides an overlap, so a child injected after an ancestor's default is not a fill.
 * @param path - Current pointer of the published field
 * @param automaticWrites - Pointers the operation's reactions wrote, with the reaction that wrote each last, in the
 * order of their last writes; absent when no reaction write survived
 * @returns Whether a `default` is the latest covering write, which makes a misfit there a `fill`
 */
export const isDefaultFill = (
  path: string,
  automaticWrites: ReadonlyMap<string, AutomaticWriteKind> | undefined,
): boolean => {
  if (automaticWrites === undefined) return false;
  let covering: AutomaticWriteKind | undefined;
  for (const [written, kind] of automaticWrites)
    if (path === written || isDescendantPath(path, written)) covering = kind;
  return covering === 'default';
};
