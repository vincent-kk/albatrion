import {
  parsePointerSegments,
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../types/projectedField';
import { directProjectedChildren } from './projectionReadings';

/** Lookup of actually projected routes, scoped to the lifetime of their child list. */
const childRoutes = new WeakMap<
  readonly ProjectedField[],
  ReadonlyMap<string | undefined, readonly ProjectedField[]>
>();

/**
 * Select the children that may enclose a pointer without revisiting siblings.
 * @param parent - Known ancestor at the current projection boundary
 * @param pointer - Requested data pointer at or below the parent
 * @param scope - `public` reads the published children; `discovery` reads a closing parent's
 *   latent equation children in their place
 * @returns Matching child candidates in their original projection order
 */
export function selectProjectedChildren(
  parent: ProjectedField,
  pointer: string,
  scope: 'public' | 'discovery',
): readonly ProjectedField[] {
  const depth = parsePointerSegments(parent.pointer).length;
  const token = readFormattedPointerSegment(pointer, depth);
  const readsEquationChildren = scope === 'discovery' && parent.isClosing;
  const indexed = readsEquationChildren ? undefined : directProjectedChildren.get(parent);
  const positions = indexed?.pointerPositions;
  if (indexed && positions) {
    const matches: ProjectedField[] = [];
    for (const index of positions.get(token) ?? []) {
      const field = indexed.childAt(index);
      if (field) matches.push(field);
    }
    return matches;
  }
  const children = readsEquationChildren ? (parent.equationChildren ?? []) : parent.children;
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
