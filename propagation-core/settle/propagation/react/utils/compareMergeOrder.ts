import type { Form } from '../../types/form';
import { compareMergeKeys } from './mergeOrder/compareMergeKeys';
import { readMergeKey } from './mergeOrder/readMergeKey';

/**
 * Orders two occurrences by merge order: declaration order (preorder: enclosing array places, then template ids),
 * then nested item positions. A sort reads one key per element instead (`sortIndicesByMergeOrder`).
 * @param form - The mounted form; read only.
 * @param a - An occurrence id.
 * @param b - An occurrence id.
 * @returns Negative when `a` merges first, positive when `b` does, 0 when neither does.
 */
export function compareMergeOrder(form: Form, a: number, b: number): number {
  if (form.tmpl[a] === form.graph && form.tmpl[b] === form.graph) return a - b;
  return compareMergeKeys(readMergeKey(form, a), readMergeKey(form, b));
}
