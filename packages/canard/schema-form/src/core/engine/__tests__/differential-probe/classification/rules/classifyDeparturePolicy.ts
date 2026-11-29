import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../../step-reference/isRecord';
import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize exit settings the reference loses when the enclosing object leaves.
 * @param evidence - Authored settings and the departure history.
 * @param difference - Observation of a remaining or restored descendant source.
 * @returns Reference-hole classification for Model §5 Commit rule (2).
 */
export function classifyDeparturePolicy(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const { declarations, field, history, load, writePath } = evidence;
  const group = field('group');
  const controls = declarations(group);
  const name = difference.path.slice('/group/'.length);
  if (
    !difference.path.startsWith('/group/') ||
    (name !== 'replace' && name !== 'clear') ||
    (difference.channel !== 'inactive source' &&
      difference.channel !== 'output' &&
      difference.channel !== 'value' &&
      difference.channel !== 'onChange value') ||
    controls.active !== '../open === true' ||
    load.open !== true ||
    (writePath !== '/open' && writePath !== '/reveal') ||
    !history.some(
      (entry) =>
        !('kind' in entry) && entry.path === '/open' && entry.value === false,
    )
  )
    return undefined;

  const hasPolicy = (node: unknown) =>
    name === 'replace'
      ? declarations(node).inactiveValue !== undefined
      : declarations(node).unsetOnInactive === true;
  const direct = isRecord(group.properties) && group.properties[name];
  if (hasPolicy(direct)) return 'reference-hole';
  if (
    isArray(controls.fields) &&
    controls.fields.some(
      (entry) =>
        isRecord(entry) &&
        isArray(entry.targets) &&
        entry.targets.includes(name) &&
        hasPolicy(entry),
    )
  )
    return 'reference-hole';
  if (
    isArray(group.allOf) &&
    group.allOf.some(
      (fragment) =>
        isRecord(fragment) &&
        isRecord(fragment.properties) &&
        isRecord(fragment.properties[name]) &&
        hasPolicy(fragment),
    )
  )
    return 'reference-hole';
  return undefined;
}
