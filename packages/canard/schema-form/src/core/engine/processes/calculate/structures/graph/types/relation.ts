import type { Standing } from '../../../../../foundations/utils/ranks/standing';

/** Where a declaration stands in a template: which declaration at the root it comes from, and where it stands below that one. */
export interface RootStanding extends Standing {
  /** Index of the root declaration. -1 for one that extends none, which only refers to another, and in the graph of the form. */
  readonly root: number;
  /** Its position where the template was compiled. It tells apart two that stand beside each other in every order. */
  readonly position: number;
}

/** Where a declaration at the root of a template stands at one place, with those it extends in the templates around. */
export interface PlacedStanding extends RootStanding {
  /** The group of the root declaration it extends (`RootOrder.groups`); -1 for none. */
  readonly group: number;
  /** Where that one stands; absent where everything it is compared with extends the same one. */
  readonly above?: PlacedStanding;
}

/** How the root declarations of a template stand to each other. */
export interface RootOrder {
  /**
   * The group of each one. Two of different groups stand in the order of the groups at every place. Those of one group stand
   * beside each other, or conditions around the template can change their order.
   */
  readonly groups: readonly number[];
  /** Where each one stands where the template was compiled. */
  readonly compiled: readonly PlacedStanding[];
}

/** The order of some root declarations, as one reader in the template finds it. */
export interface PlaceOrder extends RootOrder {
  /** The occurrences that hold where a declaration stands at the place, for those whose order can change. */
  readonly read: ReadonlyMap<number, number>;
}

/**
 * How one declaration stands to another. Each order is negative when it comes before the other one, positive when it comes
 * after, and 0 when the two stand beside each other, as a reference and its target do.
 */
export interface Relation {
  /** In the order the declarations are written, which decides the first type and, for handlers of one rank, whose names go first. */
  readonly authoredOrder: number;
  /** In the order in which settings replace each other: by rank, with the place of a property among its siblings left out. */
  readonly settingOrder: number;
  /** By the references followed, fewer last. It decides the settings of two beside each other; 0 for all others. */
  readonly referenceOrder: number;
  /**
   * In the order the blueprint collects two of one rank, which no other order tells: what a declaration refers to comes after
   * it, but its own pieces and their fields after those of what it refers to. 0 while only the pieces below can tell.
   */
  readonly besideOrder: number;
}
