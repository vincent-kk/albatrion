import { LOOP_BUDGET } from '../../constants/loopBudget';
import { isSame } from '../../utils/values/isSame';
import { tuplesAgree } from './tuplesAgree';

/**
 * Charges a loop member for the facts it consumed (MODEL 224): its first tuple in the run and each tuple that does
 * not agree with its latest charged tuple. A restart keeps the counts and the latest charged tuples.
 * @param charged - Per member, its latest charged tuple; updated when this tuple is charged.
 * @param counts - Per member, the charges so far; incremented when this tuple is charged.
 * @param i - The member's index in the run.
 * @param c - The facts the member consumes now, in read order.
 * @returns False when this charge exceeds the loop budget (the run exhausts), true otherwise.
 */
export function chargeTuple(
  charged: (unknown[] | undefined)[],
  counts: number[],
  i: number,
  c: unknown[],
): boolean {
  if (charged[i] !== undefined && tuplesAgree(c, charged[i]!, isSame)) return true;
  if (++counts[i] > LOOP_BUDGET) return false;
  charged[i] = c;
  return true;
}
