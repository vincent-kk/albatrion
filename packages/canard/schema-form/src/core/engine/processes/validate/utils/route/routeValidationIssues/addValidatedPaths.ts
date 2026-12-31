import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isWithinPaths } from '../isWithinPaths';

/**
 * Add the places a validation was asked for to those that validations covered.
 * @param former - The places covered before.
 * @param paths - The places of the request.
 * @returns The covered places; one below another that is covered already is left out.
 */
export const addValidatedPaths = (
  former: ReadonlySet<string> | undefined,
  paths: ReadonlySet<string>,
): ReadonlySet<string> => {
  const covered = new Set<string>();
  for (const path of former ?? EMPTY_ARRAY)
    if (paths.has(path) || !isWithinPaths(path, paths)) covered.add(path);
  for (const path of paths) if (!isWithinPaths(path, covered)) covered.add(path);
  return covered;
};
