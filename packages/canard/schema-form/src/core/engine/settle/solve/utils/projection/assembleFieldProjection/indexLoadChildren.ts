import type { FieldPath } from '../../../../types/address';
import type { ProjectedField } from '../../../types/projectedField';

/** Typed lookup and traversal of positions admitted to load protection. */
export type LoadRoutes = Pick<ReadonlyMap<FieldPath[number], number>, 'get' | 'keys'>;

/**
 * Build the direct child index for load protection reads.
 * @param children - Child contributions in authored order
 * @returns Selected typed positions except virtual views
 */
export function indexLoadChildren(
  children: Iterable<ProjectedField>,
): ReadonlyMap<FieldPath[number], number> {
  const routes = new Map<FieldPath[number], number>();
  let ordinal = 0;
  for (const child of children) {
    const token = child.source.path.at(-1);
    if (token !== undefined && child.template.kind !== 'virtual') routes.set(token, ordinal);
    ordinal++;
  }
  return routes;
}
