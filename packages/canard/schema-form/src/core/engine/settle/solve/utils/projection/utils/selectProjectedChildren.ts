import {
  parsePointerSegments,
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../types/projectedField';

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
  children = parent.isClosing ? (parent.equationChildren ?? []) : parent.children,
): readonly ProjectedField[] {
  const depth = parsePointerSegments(parent.pointer).length;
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
  return routes.get(readFormattedPointerSegment(pointer, depth)) ?? [];
}
