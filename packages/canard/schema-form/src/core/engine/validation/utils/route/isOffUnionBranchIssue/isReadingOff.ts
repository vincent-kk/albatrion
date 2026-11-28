import type { Nullable } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { SchemaFragment } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import { isBaseOff } from './isBaseOff';
import { isOpenPointer } from './isOpenPointer';
import { readBoundFragments } from './readBoundFragments';
import type { ReadingBase, RouteIndex } from './routeIndex';
import type { WalkStep } from './walkReading';

/**
 * Decide whether a walked reading says, on complete knowledge, that the issue comes from schema
 * the form did not select. It is off by a union step: the walk passes `oneOf/<i>` or
 * `anyOf/<i>` of a closed object at a host before any untracked step, the branch fragment is
 * bound there, no copy of it is committed and a copy of another branch of the union is. It is
 * off by its base when `isBaseOff` holds. Every other walked reading is unknown.
 * @param base - The reading's base object.
 * @param steps - The walk's steps in location order.
 * @param hostDepth - Instance depth of the base host.
 * @param hostAt - Occurrence at an instance depth along the evaluated path, or null when none.
 * @param index - The blueprint's routing index.
 * @param fragments - The blueprint's fragment table, indexed by fragment id.
 * @param isActive - Committed branch evidence for a fragment at an occurrence.
 * @returns True only when the reading is off.
 */
export const isReadingOff = <Self extends FieldNodeRecord<Self>>(
  base: ReadingBase,
  steps: readonly WalkStep[],
  hostDepth: number,
  hostAt: (depth: number) => Nullable<Self>,
  index: RouteIndex,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  for (const step of steps) {
    if (!step.rule.isTracked) break;
    if (!step.rule.isUnion || isOpenPointer(index.openRoots, step.owner))
      continue;
    const host = hostAt(hostDepth + step.moves);
    if (host && isUnionStepOff(step, host, fragments, isActive)) return true;
  }
  const host = hostAt(hostDepth);
  return (
    host !== null &&
    !isOpenPointer(index.openRoots, base.pointer) &&
    isBaseOff(base.pointer, host, index, fragments, isActive)
  );
};

/**
 * Decide one union step at its host.
 * @param step - A `oneOf/<i>` or `anyOf/<i>` step of a closed object.
 * @param host - Occurrence the step applies at.
 * @param fragments - The blueprint's fragment table.
 * @param isActive - Committed branch evidence.
 * @returns True when the branch is bound and uncommitted while another branch of the union is committed.
 */
const isUnionStepOff = <Self extends FieldNodeRecord<Self>>(
  step: WalkStep,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const union = appendSegment(step.owner, step.keyword);
  const branch = appendSegment(union, step.argument ?? '');
  const bound = readBoundFragments(host, fragments);
  const copies = bound.filter((fragment) => fragment.schemaPath === branch);
  if (!copies.length || copies.some((copy) => isActive(copy, host)))
    return false;
  return bound.some(
    (fragment) =>
      fragment.schemaPath !== branch &&
      fragment.schemaPath.startsWith(union + '/') &&
      /^\d+$/.test(fragment.schemaPath.slice(union.length + 1)) &&
      isActive(fragment, host),
  );
};
