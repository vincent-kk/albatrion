import { hasSameContent } from './isSameIssue/hasSameContent';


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
