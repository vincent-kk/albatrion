import { compareNumberLists } from '../../../../../foundations/utils/compute/compareNumberLists';
import type {
  FragmentWay,
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../structures/blueprint';

/** By field from the root on, the steps in which a way comes to a declaration of it. */
type FirstWay = readonly (readonly number[])[];

/** The step to what a reference refers to, which is collected with its pieces before the pieces beside the reference. */
const REFERENCE_STEP = [-1];

/**
 * Put declarations in the order in which they are collected by their first way of a kind. They are listed by their first way of
 * all, which can be of another kind.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations, by their first way.
 * @param follow - Tells for a way to the declaration of a fragment whether it leads into an open alternative, from whether what holds
 *   the declaration lies in one; undefined for a way that is not of the kind. Every way from the root of the form on has to be.
 * @returns A new list; those without such a way stay last.
 */
export function orderByWay(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
  follow: (
    id: number,
    way: FragmentWay,
    isInside: boolean,
  ) => boolean | undefined,
): readonly PropertyDeclaration[] {
  const known = [false, true].map(() => new Map<number, FirstWay | undefined>());
  /** Read the first way that ends inside an open alternative, or the first one that does not. */
  const read = (id: number, isInside: boolean): FirstWay | undefined => {
    const met = known[Number(isInside)];
    if (met.has(id)) return met.get(id);
    // A definition that holds itself is met first where it is not below itself.
    met.set(id, undefined);
    const { ways } = fragments[id];
    const [first] = ways
      .flatMap((way) =>
        [false, true]
          .filter((isAround) => follow(id, way, isAround) === isInside)
          .map((isAround) => ({ way, holder: read(way.holderId, isAround) })),
      )
      .flatMap(({ way: { place = REFERENCE_STEP }, holder }) => {
        if (!holder) return [];
        // The declarations of a field are collected in the order of what holds them, wherever the name stands there.
        const isField = place[0] === 0;
        return isField
          ? [[...holder, []]]
          : [[...holder.slice(0, -1), [...holder[holder.length - 1], ...place]]];
      })
      .sort(compareWays);
    const way: FirstWay | undefined =
      ways.length === 0 && !isInside ? [[]] : first;
    met.set(id, way);
    return way;
  };
  const readFirst = (id: number): FirstWay | undefined => {
    const [outside, inside] = [read(id, false), read(id, true)];
    return outside && inside
      ? [outside, inside].sort(compareWays)[0]
      : (outside ?? inside);
  };
  return declarations.slice().sort((one, other) => {
    const [left, right] = [readFirst(one.fragmentId), readFirst(other.fragmentId)];
    if (left && right) return compareWays(left, right);
    return Number(!left) - Number(!right);
  });
}

/** Compare two ways to one field from the root on. */
function compareWays(left: FirstWay, right: FirstWay): number {
  const at = left.findIndex(
    (steps, level) => compareNumberLists(steps, right[level]) !== 0,
  );
  return at < 0 ? 0 : compareNumberLists(left[at], right[at]);
}
