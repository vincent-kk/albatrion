import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
} from '../../../graph/types/selection';
import { getWalkReader } from './getWalkReader';
import { orderApplied } from './orderApplied';
import type { StandingReader } from './placeStanding';

/**
 * Read which contributions apply at an address: the ones whose guards hold. The `active` conditions they state for the field
 * decide its liveness apart (`Graph.ownGate`). A contribution and the ways to it are asked by one test: with two, one that
 * applies could have no open way and be lost.
 * @param plan - The address's bound contributions.
 * @param holds - Tells whether a guard holds.
 * @param read - Reads where a root declaration of the template stands at the place.
 * @returns The selected contributions in their orders at the place.
 */
export function collectApplied(
  plan: Pick<SelectionPlan, 'contributions' | 'candidates' | 'walk'>,
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
): AppliedContributions {
  const { contributions, walk } = plan;
  if (walk) {
    const reader = getWalkReader({ walk, contributions });
    const name = reader.name(holds, read);
    return orderApplied(plan, reader.walk(name, holds, read));
  }
  const indices: number[] = [];
  for (let index = 0; index < contributions.length; index++)
    if (contributions[index].guards.every(holds)) indices.push(index);
  return {
    key: indices.join(KEY_JOIN_SEPARATOR),
    contributions: indices.map((index) => contributions[index]),
  };
}
