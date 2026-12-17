import type { Form } from '../../../../structures/state/types/form';
import { compareMergeKeys } from './mergeOrder/compareMergeKeys';
import { readMergeKey } from './mergeOrder/readMergeKey';

/**
 * Orders two occurrences by merge order: declaration order (preorder: enclosing array places, then template ids),
 * then nested item positions. A sort reads one key per element instead (`sortIndicesByMergeOrder`).
 * @param form - The mounted form; read only.
 * @param left - An occurrence id.
 * @param right - An occurrence id.
 * @returns Negative when `a` merges first, positive when `b` does, 0 when neither does.
 */
export function compareMergeOrder(form: Form, left: number, right: number): number {
  if (form.template[left] === form.graph && form.template[right] === form.graph) return left - right;
  return compareMergeKeys(readMergeKey(form, left), readMergeKey(form, right));
}
