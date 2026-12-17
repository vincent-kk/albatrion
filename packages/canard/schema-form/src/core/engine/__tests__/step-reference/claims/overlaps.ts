import { atOrBelow } from '../atOrBelow';

/**
 * Test whether two addressed reads or writes share a subtree.
 * @param left - First absolute pointer.
 * @param right - Second absolute pointer.
 * @returns Whether either path contains the other, including equality.
 */
export function overlaps(left: string, right: string): boolean {
  return atOrBelow(left, right) || atOrBelow(right, left);
}
