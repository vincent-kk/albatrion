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
    if (one === other) continue;
    const isContainer = isArray(one)
      ? isArray(other)
      : isPlainObject(one) && isPlainObject(other);
    if (!isContainer) {
      if (stableEquals(one, other)) continue;
      return false;
    }
    const partners = met.get(one);
    if (partners?.has(other)) continue;
    if (partners) partners.add(other);
    else met.set(one, new Set([other]));
    const keys = Reflect.ownKeys(one as object);
    if (keys.length !== Reflect.ownKeys(other as object).length) return false;
    for (const key of keys) {
      if (!hasOwnProperty(other, key)) return false;
      pairs.push([Reflect.get(one as object, key), Reflect.get(other as object, key)]);
    }
  }
  return true;
};
