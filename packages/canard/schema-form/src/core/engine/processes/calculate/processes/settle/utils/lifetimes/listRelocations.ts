import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { toOccurrenceRef } from './toOccurrenceRef';
import { listPreviousSubtree } from './listPreviousSubtree';

/**
 * List the lifetimes an insertion or a removal moves (MODEL 86: survivors move with their sources; positions change,
 * refs never do): every given item and every lifetime below it, with the address its last reading shows. Read before
 * the operation; each moved occurrence also becomes a candidate, so its reading takes the new address.
 * @param engineState - The engine state; reads the readings of the last boundary.
 * @param refs - The preceding refs of the moved item roots in position order, with -1 for a row that showed nothing (`listShownRefs`).
 * @param candidates - Gains the moved occurrences.
 * @returns The relocations.
 */
export function listRelocations(engineState: EngineState, refs: readonly number[], candidates: number[]): SettledOutcome['relocations'][number][] {
  const relocations: SettledOutcome['relocations'][number][] = [];
  for (const root of refs) for (const ref of listPreviousSubtree(engineState, root, [])) {
    const id = engineState.idOf[ref];
    if (id < 0) continue;
    relocations.push({ ref: toOccurrenceRef(ref), previousSegments: engineState.readings[ref]!.segments });
    candidates.push(id);
  }
  return relocations;
}
