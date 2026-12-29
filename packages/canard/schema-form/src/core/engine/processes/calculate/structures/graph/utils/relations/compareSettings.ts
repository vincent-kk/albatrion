import type { Relation } from '../../types/relation';

/**
 * Tell which of two declarations gives a setting that takes one value.
 * @param relation - How the first one stands to the second one.
 * @returns Positive when the first one does, negative when the second one does, 0 when nothing tells them apart.
 */
export const compareSettings = ({
  settingOrder,
  referenceOrder,
  authoredOrder,
}: Relation): number => settingOrder || referenceOrder || authoredOrder;
