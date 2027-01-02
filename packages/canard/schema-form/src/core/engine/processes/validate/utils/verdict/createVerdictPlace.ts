import type { VerdictPlace } from '../../../../structures/record';

/**
 * Create a place of which nothing is known.
 * @param name - The key or position in the place above.
 * @param parent - The place above, which gains it. Without one the place belongs to no node.
 */
export const createVerdictPlace = (
  name = '',
  parent?: VerdictPlace,
): VerdictPlace => {
  const place: VerdictPlace = {
    name,
    parent,
    children: new Map(),
    issues: [],
    isJudged: false,
  };
  parent?.children.set(name, place);
  return place;
};
