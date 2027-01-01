import type { Standing } from '../../../../../foundations/utils/ranks/standing';

/** Where a declaration stands in a template: which declaration at the root it comes from, and where it stands below that one. */
export interface RootStanding extends Standing {
  /** Index of the root declaration. -1 for one that extends none, which only refers to another, and in the graph of the form. */
  readonly root: number;
  /** Its position where the template was compiled. It tells apart two that stand beside each other in every order. */
  readonly position: number;
}

/**
 * Where a declaration stands by the ways that are open to it. Only standings told by one template can be compared.
 */
export interface PlacedStanding {
  /** Its first open way. Names, types and lists of pieces follow it. */
  readonly first: Standing;
  /** Its last open way, by how settings replace each other. */
  readonly last: Standing;
  /** Whether more than one way is open, so that a shape it holds is not the only one. */
  readonly isSeveral: boolean;
}

/** How the root declarations of a template stand to each other. */
export interface RootOrder {
  /**
   * The group of each one. Two of different groups stand in the order of the groups at every place. Those of one group stand
   * beside each other, or conditions around the template can change their order. -1 for a declaration below the root, whose
   * standing begins with the group already.
   */
  readonly groups: readonly number[];
  /** Where each one stands where the template was compiled, as its place tells it (`PlacedStanding`). */
  readonly compiledStandings: readonly PlacedStanding[];
}

/** The order of some root declarations, as one reader in the template finds it. */
export interface PlaceOrder extends RootOrder {
  /** The occurrences that hold where a declaration stands at the place, for those whose order can change. */
  readonly read: ReadonlyMap<number, number>;
  /**
   * Those of them that stand to the others as they were compiled at every place. Only whether several of their ways are open is
   * read there: a rank that a place tells compares only with others that it tells.
   */
  readonly countedIndexes?: ReadonlySet<number>;
  /**
   * The questions about declarations that the reader does not compare with another one, by declaration. It leaves them unread, so its
   * ranks compare with each other alone; who tells others the ranks has to read them. Undefined where nothing is left out.
   */
  readonly unread?: ReadonlyMap<number, number>;
}
