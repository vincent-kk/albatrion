import type { PlaceOrder } from '../../../../../../structures/graph/types/relation';

/** The order in a graph without root declarations. */
export const NO_ORDER: PlaceOrder = {
  groups: [],
  compiled: [],
  read: new Map(),
};
