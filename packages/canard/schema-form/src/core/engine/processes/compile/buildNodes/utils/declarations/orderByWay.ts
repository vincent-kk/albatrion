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
 * @param counts - Tells whether a way is of the kind. Every way from the root of the form on has to be.
 * @returns A new list; those without such a way stay last.
 */
export function orderByWay(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
  counts: (way: FragmentWay) => boolean,
): readonly PropertyDeclaration[] {
  const known = new Map<number, FirstWay | undefined>();
  const read = (id: number): FirstWay | undefined => {
    if (known.has(id)) return known.get(id);
    // A definition that holds itself is met first where it is not below itself.
    known.set(id, undefined);
    const { ways } = fragments[id];
    const [first] = ways
      .flatMap((way) => {
        const { holderId, place = REFERENCE_STEP } = way;
        const holder = counts(way) ? read(holderId) : undefined;
        if (!holder) return [];
        // The declarations of a field are collected in the order of what holds them, wherever the name stands there.
        const isField = place[0] === 0;
        return isField
          ? [[...holder, []]]
          : [[...holder.slice(0, -1), [...holder[holder.length - 1], ...place]]];
      })
      .sort(compareWays);
    const way: FirstWay | undefined = ways.length === 0 ? [[]] : first;
    known.set(id, way);
    return way;
  };
  return declarations.slice().sort((one, other) => {
    const [left, right] = [read(one.fragmentId), read(other.fragmentId)];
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
