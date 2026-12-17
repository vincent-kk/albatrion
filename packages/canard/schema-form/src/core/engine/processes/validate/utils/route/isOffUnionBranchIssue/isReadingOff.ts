import type { Nullable } from '@aileron/declare';

import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { areReferenceApplicationsOff } from './areReferenceApplicationsOff';
import { isBaseOff } from './isBaseOff';
import { isOpenPointer } from './isOpenPointer';
import { isUnionStepOff } from './isUnionStepOff';
import type { ReadingBase, RouteIndex } from './routeIndex';
import type { ReadingWalk } from './walkReading';

/** What decides, for every reading of one issue, whether a branch is selected. */
export interface RoutingEvidence<Self> {
  /** The blueprint's routing index. */
  readonly index: RouteIndex;
  /** The blueprint's fragment table, indexed by fragment id. */
  readonly fragments: readonly SchemaFragment[];
  /** Committed branch evidence for a fragment at an occurrence. */
  readonly isActive: (fragment: SchemaFragment, host: Self) => boolean;
}

/**
 * Decide whether a walked reading says, on complete knowledge, that the issue comes from schema
 * the form did not select. It is off by a union step: the walk passes `oneOf/<i>` or
 * `anyOf/<i>` of a closed object at a host before any untracked step, the branch fragment is
 * bound there, no copy of it is committed and a copy of another branch of the union is. It is
 * off by its base when `isBaseOff` holds. Every other walked reading is unknown.
 * @param base - The reading's base object.
 * @param walk - The walk's steps in location order, with the instance depth of the base host.
 * @param hostAt - Occurrence at an instance depth along the evaluated path, or null when none.
 * @param evidence - Routing index, fragment table and committed branches.
 * @param missingChildHost - Nearest live node at a missing child, or null when no child is missing.
 * @returns True only when the reading is off.
 */
export const isReadingOff = <Self extends FieldNodeRecord<Self>>(
  base: ReadingBase,
  { steps, hostDepth }: Extract<ReadingWalk, { kind: 'walked' }>,
  hostAt: (depth: number) => Nullable<Self>,
  { index, fragments, isActive }: RoutingEvidence<Self>,
  missingChildHost: Nullable<Self>,
): boolean => {
  for (const step of steps) {
    if (!step.rule.isTracked) break;
    if (!step.rule.isUnion || isOpenPointer(index.openRoots, step.owner))
      continue;
    const host = hostAt(hostDepth + step.moves);
    if (host && isUnionStepOff(step, host, fragments, isActive)) return true;
  }
  const host = hostAt(hostDepth);
  if (!host && missingChildHost)
    return areReferenceApplicationsOff(
      base.schema,
      missingChildHost,
      index,
      fragments,
      isActive,
    );
  return (
    host !== null &&
    !isOpenPointer(index.openRoots, base.pointer) &&
    isBaseOff(base.pointer, host, index, fragments, isActive)
  );
};
