import type { ContributionInput } from './contributionInput';

/** The place one declaration of an object gives a child among the handlers of one rank. */
export interface HandlerPlace {
  /** The object's own declaration whose `properties` name the child. It counts only while it applies. */
  readonly owner: ContributionInput;
  /** The position of the name in those `properties`. */
  readonly index: number;
  /** A number that no other name of the object shares, by the order the declarations have where the object was compiled. */
  readonly place: number;
}

/**
 * The order in which the handlers below the children of one object are asked when their rank and item positions are equal:
 * the places of each child name, ascending. It is not the layout, which lists all fields of a `$ref`'s target before those
 * its place adds.
 */
export type HandlerOrder = ReadonlyMap<string, readonly HandlerPlace[]>;
