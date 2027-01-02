import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type {
  BlueprintGate,
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../structures/blueprint';
import { createWayLister } from './orderWays/createWayLister';

/** One way that brings a declaration to its field. */
interface OrderedWay {
  /** The declaration that the way brings. */
  readonly declaration: PropertyDeclaration;
  /** The conditions of this way. */
  readonly gates: readonly BlueprintGate[];
  /** Whether the way stands before those behind it in the list for certain. */
  readonly isPlaced: boolean;
}

/**
 * List the declarations of a field once for each way that brings them, as they stand where every way is written out.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations of the field, by their first way.
 * @returns The ways in order. A declaration whose ways have no known place (`createWayLister`) comes once, with the conditions of all of
 *   them and in front, because one of them can be the first.
 */
export function orderWays(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
): readonly OrderedWay[] {
  const listWays = createWayLister(fragments, declarations);
  return declarations
    .flatMap((declaration) => {
      const ways = listWays(declaration.fragmentId);
      return ways
        ? ways.map((way) => ({ declaration, isPlaced: true, ...way }))
        : [{ declaration, isPlaced: false, gates: declaration.gates, steps: [] }];
    })
    .sort((left, right) => compareNumberLists(left.steps, right.steps));
}
