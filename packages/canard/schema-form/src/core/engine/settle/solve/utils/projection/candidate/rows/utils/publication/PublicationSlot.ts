/**
 * Slots of one handle or lifetime in a link store. `Leaf` keys the handle's own parent link; a branch
 * is keyed by the adjacent leaf pair it separates: `RightStart` of the right leaf when that is a
 * handle, else `LeftEnd` of the left leaf.
 */
export const PublicationSlot = { Leaf: 0, RightStart: 1, LeftEnd: 2 } as const;

/** One of the three slots a handle keys. */
export type PublicationSlot = (typeof PublicationSlot)[keyof typeof PublicationSlot];
