import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { SolvedView } from '../../../types/solvedState';
import { CheckpointReadings } from '../../utils/view/CheckpointReadings';
import { CheckpointRow } from '../../utils/projection/candidate/rows/CheckpointRow';
import { ViewRunSummaries } from '../../utils/view/ViewRunSummaries';

/**
 * Inspect retained own data edges and the branch-proof ephemerons of occupied rows.
 * @param views - Fixed set of held solved versions, without querying reading getters
 * @returns Identity-deduplicated retention counts and known predecessor lookup edges.
 */
export function censusBorrowedLifetime(views: readonly SolvedView[]) {
  const pending: unknown[] = views.map(({ fields }) => fields);
  const visited = new Set<object>();
  let predecessorClosures = 0;
  let temporaryRoots = 0;
  let pages = 0;
  let rows = 0;
  let proofs = 0;
  let wrappers = 0;
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object' || visited.has(value)) continue;
    visited.add(value);
    if (value instanceof CheckpointReadings) {
      const retained = Reflect.get(value, '__borrowed__');
      if (retained && typeof Reflect.get(retained, 'read') === 'function') {
        predecessorClosures++;
        temporaryRoots++;
      }
      const observations = Reflect.get(value, '__observations__');
      for (const id of value.keys()) if (observations?.read(id)) wrappers++;
    }
    if (value instanceof CheckpointRow) {
      rows++;
      const proof = ViewRunSummaries.before(value.reading);
      if (proof && !visited.has(proof)) { proofs++; pending.push(proof); }
    }
    if (hasOwnProperty(value, 'owner') &&
      (Array.isArray(Reflect.get(value, 'values')) || Array.isArray(Reflect.get(value, 'children')))) pages++;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (descriptors.pointer && descriptors.value?.get && descriptors.output?.get && descriptors.children?.get)
      temporaryRoots++;
    if (value instanceof Map && Object.getPrototypeOf(value) === Map.prototype)
      for (const [key, item] of value) pending.push(key, item);
    for (const descriptor of Object.values(descriptors))
      if ('value' in descriptor) pending.push(descriptor.value);
  }
  return { predecessorClosures, temporaryRoots, pages, rows, proofs, wrappers };
}
