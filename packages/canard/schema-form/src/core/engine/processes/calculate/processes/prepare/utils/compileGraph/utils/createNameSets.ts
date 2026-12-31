import { numberNames } from './createNameSets/numberNames';

/** A step on the path of a set: its names in one order for all sets. */
interface NameNode {
  /** The names on the path are one of the sets. */
  isSet: boolean;
  /** The steps to longer sets, by the number of the added name. */
  readonly next: Map<number, NameNode>;
}

/** Sets of names that can be asked for a set inside a list. */
export interface NameSets {
  /** Add the names of one of the lists the sets were created for. */
  readonly add: (names: readonly string[]) => void;
  /** Tell whether all names of some set are in this list. */
  readonly hasWithin: (names: readonly string[]) => boolean;
}

/**
 * Create sets of names that share their beginnings, so that a question follows only names it holds itself instead of going
 * over all sets.
 * @param lists - The lists that may be added. Names are put in the order of their places in them: conditions stand outermost
 *   first, and lists that part at an outer condition then part at the first step.
 */
export function createNameSets(
  lists: readonly (readonly string[])[],
): NameSets {
  const numbers = numberNames(lists);
  const root = createNode();
  const arrange = (names: readonly string[]) =>
    [...new Set(names.map((name) => numbers.get(name)))]
      .filter((number) => number !== undefined)
      .sort((left, right) => left - right);
  const add = (names: readonly string[]) => {
    let node = root;
    for (const number of arrange(names)) {
      // A set inside this one answers every question that this one would.
      if (node.isSet) return;
      const next = node.next.get(number) ?? createNode();
      node.next.set(number, next);
      node = next;
    }
    node.isSet = true;
    node.next.clear();
  };
  return { add, hasWithin: (names) => hasBelow(root, arrange(names), 0) };
}

/** Create the node of a path that no set ends at yet. */
const createNode = (): NameNode => ({ isSet: false, next: new Map() });

/** Tell whether a path that goes on from a node with numbers of the list, from a position on, ends at a set. */
const hasBelow = (node: NameNode, held: readonly number[], from: number): boolean => {
  if (node.isSet) return true;
  for (let at = from; at < held.length; at++) {
    const next = node.next.get(held[at]);
    if (next && hasBelow(next, held, at + 1)) return true;
  }
  return false;
};
