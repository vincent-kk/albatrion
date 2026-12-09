import type { ProjectedField } from '../../../types/projectedField';
import { directProjectedChildren } from './projectionReadings';

/**
 * Count a projected field's public children without building them. A branch with a direct child
 * lookup (a live object or array that is not opaque) answers from its contributions; any other field
 * reads its child list, which a field bound without assembly readings holds as a plain list and an
 * opaque field as the shared empty list.
 * @param field - A projected occurrence
 * @returns The length `field.children` has
 */
export function readPublicChildCount(field: ProjectedField): number {
  return directProjectedChildren.get(field)?.count ?? field.children.length;
}
