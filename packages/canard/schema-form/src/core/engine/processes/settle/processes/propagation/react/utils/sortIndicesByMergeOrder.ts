import type { Form } from '../../../../structures/state/types/form';
import { compareMergeKeys } from './mergeOrder/compareMergeKeys';
import { readMergeKey } from './mergeOrder/readMergeKey';

/**
 * List the indices of `ids` in merge order (`compareMergeOrder`'s order), equal keys in list order. Read item keys
 * before the sort. Own-graph occurrences compare by id with each other and use [[id], []] when compared with an item.
 * @param form - The mounted form; read only.
 * @param ids - Occurrence ids.
 * @returns A new list of the indices 0..ids.length-1.
 */
export function sortIndicesByMergeOrder(form: Form, ids: readonly number[]): number[] {
  const keys = ids.map((id) => form.template[id] === form.graph ? null : readMergeKey(form, id));
  return ids.map((_, index) => index).sort((innerLeft, innerRight) => {
    const left = keys[innerLeft];
    const right = keys[innerRight];
    if (left === null && right === null) return ids[innerLeft] - ids[innerRight];
    return compareMergeKeys(left ?? [[ids[innerLeft]], []], right ?? [[ids[innerRight]], []]);
  });
}
