import type { PlaceQuestion, RootSite } from '../../../../../../types/templatePlace';

/** Annotates the lazily created maps by the ways of the second declaration. */
type ListsByWays = Map<RootSite['ways'], PlaceQuestion['conditionLists']>;

/**
 * List the conditions of the ways of two declarations, one list for all questions about the same ways: what a place binds for
 * one question then serves the others (`createConditionBinder`).
 * @returns Reads the list for the ways of a first and of a second declaration.
 */
export function createConditionReader() {
  const known = new Map<RootSite['ways'], ListsByWays>();
  return (left: RootSite['ways'], right: RootSite['ways']) => {
    const byRight: ListsByWays = known.get(left) ?? new Map();
    known.set(left, byRight);
    const lists =
      byRight.get(right) ??
      [...left, ...right].map(({ conditions }) => conditions);
    byRight.set(right, lists);
    return lists;
  };
}
