import { observeCompoundValue } from './observeCompoundValue';
import { readCompoundValuePages } from './utils/readCompoundValuePages';
import { sameCompoundValuePages } from './utils/sameCompoundValuePages';

/**
 * Certify equal held or published contents, keeping the current runtime reference separate.
 * @param before - Earlier raw or published reference
 * @param after - Current reference as returned by the same kind of supplier
 * @returns Exact or paged equality, or absence when neither side can supply page evidence.
 */
export function samePageBackedValue(before: unknown, after: unknown): boolean | undefined {
  if (Object.is(before, after)) return true;
  if (typeof before !== 'object' || before === null || typeof after !== 'object' || after === null ||
    !observeCompoundValue.has(before) || !observeCompoundValue.has(after)) return undefined;
  const version = observeCompoundValue.get(before);
  if (version && version === observeCompoundValue.get(after)) return true;
  const from = readCompoundValuePages(before);
  if (!from) return false;
  const to = readCompoundValuePages(after, from);
  return to !== undefined && sameCompoundValuePages(from, to);
}
