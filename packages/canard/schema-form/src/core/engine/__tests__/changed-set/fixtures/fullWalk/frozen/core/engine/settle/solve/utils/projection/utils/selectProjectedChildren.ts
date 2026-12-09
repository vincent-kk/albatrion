// Frozen for judge W from src/core/engine/settle/solve/utils/projection/utils/selectProjectedChildren.ts at 544b08ba1.
import { parsePointerSegments } from '../../../../../../../helpers/jsonPointer/utils/parsePointerSegments';
import { readFormattedPointerSegment } from '../../../../../../../helpers/jsonPointer/utils/readFormattedPointerSegment';

import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
// The product's projection fills this registry; the copy reads the product's object, not a copy.
import { directProjectedChildren } from '@/schema-form/core/engine/settle/solve/utils/projection/utils/projectionReadings';

/** Lookup of actually projected routes, scoped to the lifetime of their child list. */
const childRoutes = new WeakMap<
  readonly ProjectedField[],
  ReadonlyMap<string | undefined, readonly ProjectedField[]>
>();

/**
 * Select the children that may enclose a pointer without revisiting siblings.
 * @param parent - Known ancestor at the current projection boundary
 * @param pointer - Requested data pointer at or below the parent
 * @param children - Public children when the lookup must exclude closing contributions
 * @returns Matching child candidates in their original projection order
 */
export function selectProjectedChildren(
  parent: ProjectedField,
  pointer: string,
  children?: readonly ProjectedField[],
): readonly ProjectedField[] {
  const depth = parsePointerSegments(parent.pointer).length;
  const token = readFormattedPointerSegment(pointer, depth);
  const indexed = directProjectedChildren.get(parent);
  if (!children && !parent.isClosing && indexed) {
    const positions = indexed.pointerPositions;
    if (positions) {
      const matches: ProjectedField[] = [];
      for (const index of positions.get(token) ?? []) {
        const field = indexed.childAt(index);
        if (field) matches.push(field);
      }
      return matches;
    }
  }
  children ??= parent.isClosing ? (parent.equationChildren ?? []) : parent.children;
  let routes = childRoutes.get(children);
  if (!routes) {
    const entries = new Map<string | undefined, ProjectedField[]>();
    for (const child of children) {
      const token = readFormattedPointerSegment(child.pointer, depth);
      const matches = entries.get(token);
      if (matches) matches.push(child);
      else entries.set(token, [child]);
    }
    routes = entries;
    childRoutes.set(children, routes);
  }
  if (routes.has(undefined)) return children;
  return routes.get(token) ?? [];
}
