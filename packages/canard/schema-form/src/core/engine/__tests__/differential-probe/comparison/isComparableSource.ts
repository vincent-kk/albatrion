import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../step-reference/isRecord';
import type { Reading } from '../../step-reference/types';

/**
 * Decide which inactive slot values have a counterpart in the engine getter.
 * @param path - Inactive stored address.
 * @param inactive - Public engine readings keyed by their reported path.
 * @param readings - Full independent reference readings.
 * @returns Whether the inactive source is reported whole at this path.
 */
export function isComparableSource(
  path: string,
  inactive: ReadonlyMap<string, unknown>,
  readings: ReadonlyMap<string, Reading>,
): boolean {
  if (inactive.has(path)) return true;
  const reading = readings.get(path);
  const value = reading?.keptSource;
  if (
    value === undefined ||
    (isRecord(value) && reading?.keptStrategy !== 'terminal')
  )
    return false;
  for (
    let at = path.lastIndexOf('/');
    at > 0;
    at = path.lastIndexOf('/', at - 1)
  ) {
    const ancestor = path.slice(0, at);
    const parent = readings.get(ancestor);
    if (
      isArray(inactive.get(ancestor)) ||
      (parent?.isLive === false && isArray(parent.keptSource))
    )
      return false;
  }
  return true;
}
