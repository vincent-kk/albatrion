import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../isRecord';

/**
 * Compare frozen Solve facts with key enumeration order intact.
 * @param left - Fact from the preceding component start.
 * @param right - Fact from the current component start.
 * @returns Whether the two inputs preserve every model-visible distinction.
 */
export function sameConsumedFact(left: unknown, right: unknown): boolean {
  if (left === right || (Number.isNaN(left) && Number.isNaN(right)))
    return true;
  if (isArray(left) && isArray(right) && left.length !== right.length)
    return false;
  if (isArray(left) !== isArray(right)) return false;
  if (
    !(isRecord(left) || isArray(left)) ||
    !(isRecord(right) || isArray(right))
  )
    return false;
  const a = Object.entries(left);
  const b = Object.entries(right);
  return (
    a.length === b.length &&
    a.every(
      ([key, value], index) =>
        key === b[index][0] && sameConsumedFact(value, b[index][1]),
    )
  );
}
