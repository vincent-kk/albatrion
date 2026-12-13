import type { ProjectedField } from '../../../types/projectedField';
import { supplyVirtualTuple } from '../readVirtualTuples/supplyVirtualTuple';
import type { ObjectRoutes } from './objectRoutes';

/**
 * Resolve observers to the same public tuple version without reading sibling positions.
 * @param childAt - Current raw contribution by authored ordinal
 * @param routes - Named inputs whose authored order is fixed in this layout
 * @returns A version-bound reader for either a physical child or a virtual tuple
 */
export function readPublicChild(
  childAt: (ordinal: number) => ProjectedField | undefined,
  routes: ObjectRoutes,
): (ordinal: number) => ProjectedField | undefined {
  const tuples = new Map<number, ProjectedField>();
  const readMember = (name: string) => {
    const positions = routes.positions.get(name) ?? [];
    for (let index = positions.length - 1; index >= 0; index--) {
      const field = childAt(positions[index]);
      if (field?.isLive && field.template.kind !== 'virtual')
        return field.value;
    }
    return undefined;
  };
  return (ordinal) => {
    const child = childAt(ordinal);
    if (!child?.isLive || child.template.fields === undefined) return child;
    const previous = tuples.get(ordinal);
    if (previous) return previous;
    const tuple = supplyVirtualTuple(child, readMember);
    tuples.set(ordinal, tuple);
    return tuple;
  };
}
