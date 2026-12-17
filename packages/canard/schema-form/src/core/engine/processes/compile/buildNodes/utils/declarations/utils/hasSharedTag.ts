import { equals } from '@winglet/common-utils/object';

/**
 * Tell whether two branches of one union claim the same discriminator tag.
 * @param claimed - Tags of the earlier branches.
 * @param tags - Tags of the next branch.
 * @returns Whether some tag is in both lists, compared by value.
 */
export function hasSharedTag(
  claimed: readonly unknown[],
  tags: readonly unknown[],
): boolean {
  return tags.some((tag) => claimed.some((earlier) => equals(earlier, tag)));
}
