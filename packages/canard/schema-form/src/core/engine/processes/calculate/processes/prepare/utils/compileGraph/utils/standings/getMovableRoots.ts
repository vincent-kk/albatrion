import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type RootsByInput = Map<ContributionInput, number>;

/**
 * Get where the declarations below a field are noted that several ways bring (`noteMovable`).
 * @param unit - The unit; gains the map at the first use.
 * @param parent - The field; -1 for the root.
 * @returns By declaration, its index among those that others extend. A list of ranks does not tell a piece that only refers from
 *   what it refers to.
 */
export function getMovableRoots(
  { movableRoots }: Pick<CompileUnit, 'movableRoots'>,
  parent: number,
): RootsByInput {
  const roots: RootsByInput = movableRoots.get(parent) ?? new Map();
  movableRoots.set(parent, roots);
  return roots;
}
