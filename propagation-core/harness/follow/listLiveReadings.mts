// Unit H2: the live readings of a contract engine at its last boundary, for the contract comparisons of
// harness/follow/compareContractReading.mts.
import { joinPointer } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/helpers/jsonPointer/index.ts';
import type { FormEngine, OccurrenceRef, Reading } from '../../settle/types/engineContract/formEngine.ts';

/** One live lifetime with its data address. */
export interface LiveReading {
  /** The lifetime. */
  readonly ref: OccurrenceRef;
  /** JSON pointer of `reading.segments`. */
  readonly path: string;
  /** The engine's reading. */
  readonly reading: Reading;
}

/**
 * List every live lifetime reachable from the root through `childRefs`, parent before child.
 * @param engine - The engine after its operation.
 * @returns The live readings; empty when the root has no reading
 */
export function listLiveReadings(engine: FormEngine): LiveReading[] {
  const live: LiveReading[] = [];
  const visit = (ref: OccurrenceRef) => {
    const reading = engine.read(ref);
    if (!reading) return;
    live.push({ ref, path: joinPointer(reading.segments.map(String)), reading });
    for (const child of reading.childRefs ?? []) visit(child);
  };
  visit(engine.rootRef);
  return live;
}
