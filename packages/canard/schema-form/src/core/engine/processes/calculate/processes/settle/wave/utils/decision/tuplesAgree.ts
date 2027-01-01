import type {
  ComparedPairs,
  SettlementWork,
} from '../../../../../structures/state/types/settlementWork';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';

/**
 * Tell whether two tuples of consumed facts agree: element-wise equal content (containers by keys, leaves by `same`).
 * @param work - The open settlement; remembers the answer about two objects, whose content stays while it is open.
 * @param left - Facts read now, in read order.
 * @param right - The facts of the last observation.
 * @param same - The agreement of two leaves.
 * @param from - The first element to compare; the caller compared the ones before it.
 * @returns True when both have the same length and every pair of elements is deeply equal.
 */
export function tuplesAgree(
  work: Pick<SettlementWork, 'comparedPairs'>,
  left: unknown[],
  right: unknown[],
  same: (left: unknown, right: unknown) => boolean,
  from = 0,
): boolean {
  if (left.length !== right.length) return false;
  for (let index = from; index < left.length; index++) {
    const now = left[index];
    const last = right[index];
    if (same(now, last)) continue;
    if (now === null || typeof now !== 'object') return false;
    if (last === null || typeof last !== 'object') return false;
    const compared: ComparedPairs = (work.comparedPairs ??= new Map());
    let byNow = compared.get(same);
    if (!byNow) compared.set(same, (byNow = new WeakMap()));
    let answers = byNow.get(now);
    if (!answers) byNow.set(now, (answers = new WeakMap()));
    let agrees = answers.get(last);
    if (agrees === undefined)
      answers.set(last, (agrees = isDeepSame(now, last, same)));
    if (!agrees) return false;
  }
  return true;
}
