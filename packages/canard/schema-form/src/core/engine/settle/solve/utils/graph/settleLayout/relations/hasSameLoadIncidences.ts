import type { LoadProtection } from '../../../../../types/sourceState';
import { readLoadProtectionToken } from './readLoadProtectionToken';
import type { LayoutRelation } from './layoutRelation';

/**
 * Check whether an installed relation's load incidences still use the same protection.
 * @param relation - Prior layout, which holds only the load’s equality token
 * @param load - Protection supplied to the current immutable layout input
 * @returns Whether the current protection permits reuse of indexed incidences
 */
export function hasSameLoadIncidences(
  relation: LayoutRelation,
  load: LoadProtection | undefined,
): boolean {
  return relation.hasLoadIncidences
    ? load !== undefined && relation.loadScope === readLoadProtectionToken(load)
    : load === undefined;
}
