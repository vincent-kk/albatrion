import type { FieldPath } from '../../../../types/address';
import type { OrderedContributions } from '../recipes/OrderedContributions';
import type { LoadRoutes } from './indexLoadChildren';
import { indexLoadChildren } from './indexLoadChildren';

/**
 * Resolve load protection through retained coordinates or index a new grouping.
 * @param contributions - The pinned ordered children for this projection
 * @returns Typed positions eligible for protection reads
 */
export function createLoadRoutes(contributions: OrderedContributions): LoadRoutes {
  if (!contributions.findOrdinal) return indexLoadChildren(contributions.fields());
  let routes: ReturnType<typeof indexLoadChildren> | undefined;
  const read = () => routes ??= indexLoadChildren(contributions.fields());
  return {
    get(token: FieldPath[number]) {
      if (routes) return routes.get(token);
      const ordinal = contributions.findOrdinal?.(token);
      const field = ordinal === undefined ? undefined : contributions.at(ordinal)?.field;
      return field && field.template.kind !== 'virtual' ? ordinal : undefined;
    },
    keys: () => read().keys(),
  };
}
