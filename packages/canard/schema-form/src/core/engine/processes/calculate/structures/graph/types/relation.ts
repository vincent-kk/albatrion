import type { Standing } from '../../../../../foundations/utils/ranks/standing';

/** Where a declaration stands in a template: which declaration at the root it comes from, and where it stands below that one. */
export interface RootStanding extends Standing {
  /** Index of the root declaration. -1 for one that extends none, which only refers to another, and in the graph of the form. */
  readonly root: number;
  /** Its position where the template was compiled. It tells apart two that stand beside each other in every order. */
  readonly position: number;
}

/**
 * Where a declaration at the root of a template stands at one place, in the terms of what brings those of its group there. Only
 * standings of one group can be compared.
 */
export type PlacedStanding = Standing;

/** How the root declarations of a template stand to each other. */
export interface RootOrder {
  /**
   * The group of each one. Two of different groups stand in the order of the groups at every place. Those of one group stand
   * beside each other, or conditions around the template can change their order.
   */
  readonly groups: readonly number[];
  /** Where each one stands where the template was compiled, as its place tells it (`PlacedStanding`). */
  readonly compiled: readonly PlacedStanding[];
}

/** The order of some root declarations, as one reader in the template finds it. */
export interface PlaceOrder extends RootOrder {
  /** The occurrences that hold where a declaration stands at the place, for those whose order can change. */
  readonly read: ReadonlyMap<number, number>;
}
