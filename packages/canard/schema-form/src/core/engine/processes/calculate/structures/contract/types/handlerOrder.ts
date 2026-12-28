import type { ContributionInput } from './contributionInput';

/** The place one declaration of an object gives a child among the handlers of one rank. */
export interface HandlerPlace {
  /** The object's own declaration whose `properties` name the child. It counts only while it applies. */
  readonly owner: ContributionInput;
  /** A number that no other name of the object shares. */
  readonly place: number;
}

/**
 * The order in which the handlers below the children of one object are asked when their rank and item positions are equal:
 * the places of each child name, ascending. It is not the layout, which lists the fields of a `$ref`'s place before those of
 * its target.
 */
export type HandlerOrder = ReadonlyMap<string, readonly HandlerPlace[]>;
