import type { InstanceId } from '../../../types/address';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { SolvedView } from '../../../types/solvedState';
import type { FieldSource, StrategyOpening } from '../../../types/sourceState';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';

/** Successful solution and the state that belongs to its rollback boundary. */
export interface FirstCheckpoint {
  /** Installed and derived sources at the first completed Solve. */
  readonly sources: StoreOverlay<string, FieldSource>;
  /** Derived keys and marks at the first completed Solve. */
  readonly memory: StoreOverlay<InstanceId, FieldMemory>;
  /** Lifetimes admitted at the first completed Solve. */
  readonly completed: ReadonlySet<InstanceId>;
  /** First complete readings supplied to the reaction chooser. */
  readonly view: SolvedView;
  /** Next identity after the first complete allocation. */
  readonly nextInstance: InstanceId;
  /** Snapshot of the opening inputs belonging to this successful boundary. */
  readonly openings?: ReadonlyMap<string, StrategyOpening>;
}

/** First checkpoint and the separate writable versions for the next member step. */
interface WorkingCheckpoint {
  /** Checkpoint selected when a later layer fails. */
  readonly first: FirstCheckpoint;
  /** Working sources rooted at the captured checkpoint. */
  readonly sources: FirstCheckpoint['sources'];
  /** Working memory rooted at the captured checkpoint. */
  readonly memory: FirstCheckpoint['memory'];
  /** Live lifetimes extended by later complete Solves. */
  readonly completed: Set<InstanceId>;
}

/**
 * Keep the first solution and open separate working versions for reactions.
 * @param checkpoint - State after all advances of the first completed Solve are installed
 * @returns Snapshot and overlays whose later changes cannot affect it
 */
export function captureFirstCheckpoint(checkpoint: FirstCheckpoint): WorkingCheckpoint {
  const { sources, memory, completed, openings, ...reading } = checkpoint;
  return {
    first: {
      ...reading,
      sources,
      memory,
      completed,
      ...(openings?.size && { openings: new Map(openings) }),
    },
    sources: new StoreOverlay(sources),
    memory: new StoreOverlay(memory),
    completed: new Set(completed),
  };
}
