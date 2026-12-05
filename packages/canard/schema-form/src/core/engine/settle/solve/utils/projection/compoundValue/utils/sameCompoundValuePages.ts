import type { CompoundValuePages } from '../CompoundValuePages';

/**
 * Compare unchanged content by shared immutable cell pages.
 * @param before - Witness for the earlier value observation
 * @param after - Witness for the current observation
 * @returns Whether both denote equal model contents.
 */
export function sameCompoundValuePages(before: CompoundValuePages, after: CompoundValuePages): boolean {
  return before.isArray === after.isArray && before.width === after.width &&
    before.presence === after.presence && before.values === after.values;
}
