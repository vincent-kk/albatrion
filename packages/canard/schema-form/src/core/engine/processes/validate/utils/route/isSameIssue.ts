import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { stableEquals } from '@winglet/common-utils/object';

/**
 * Tell whether two issues are the same in everything they hold, what an enumeration of keys does not show included. Every
 * comparison of issues asks here, so two issues of one verdict and those of two verdicts are judged alike.
 * @param left - An issue
 * @param right - Another issue, or the same object
 * @returns False when they differ or one of them cannot be read
 */
export const isSameIssue = (left: unknown, right: unknown): boolean => {
  try {
    return hasSameContent(left, right);
  } catch {
    return false;
  }
};

/** Compare every own key of plain objects and lists; `stableEquals` passes over the named keys of a list. */
const hasSameContent = (left: unknown, right: unknown): boolean => {
  const met = new Map<unknown, Set<unknown>>();
  const pairs = [[left, right]];
  for (const [one, other] of pairs) {
    if (Object.is(one, other)) continue;
    // Only 0 and -0 are left as equal, which a fingerprint tells apart.
    if (one === other) return false;
    if (!holdsKeys(one) || !holdsKeys(other) || isArray(one) !== isArray(other)) {
      if (stableEquals(one, other)) continue;
      return false;
    }
    const partners = met.get(one);
    if (partners?.has(other)) continue;
    if (partners) partners.add(other);
    else met.set(one, new Set([other]));
    const keys = Reflect.ownKeys(one);
    if (keys.length !== Reflect.ownKeys(other).length) return false;
    for (const key of keys) {
      if (!hasOwnProperty(other, key)) return false;
      pairs.push([Reflect.get(one, key), Reflect.get(other, key)]);
    }
  }
  return true;
};

/** Narrow a value whose content its own keys tell. */
const holdsKeys = (value: unknown): value is object =>
  isArray(value) || isPlainObject(value);
