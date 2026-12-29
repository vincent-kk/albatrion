import type { Relation } from '../../types/relation';

/** Say how the second of two declarations stands to the first one. */
export const reverseRelation = ({
  authoredOrder,
  settingOrder,
  referenceOrder,
}: Relation): Relation => ({
  authoredOrder: 0 - authoredOrder,
  settingOrder: 0 - settingOrder,
  referenceOrder: 0 - referenceOrder,
});
