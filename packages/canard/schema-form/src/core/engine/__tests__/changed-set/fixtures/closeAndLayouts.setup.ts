import type { InstanceId } from '../../../settle/types/address';
import { CheckpointRows } from '../../../settle/solve/utils/projection/candidate/rows/CheckpointRows';

/** The parts of a sealed directory version these tests read. */
export interface Version {
  readonly rows: { read(address: number): { reading?: { instance: number; context: { dataPath: string } } } | undefined };
  readonly live: { read(instance: number): number | undefined };
  readonly order: { read(ordinal: number): InstanceId | undefined };
  readonly liveCount: number;
  readonly rowCount: number;
}

/** One close of the directory: the version it was opened on and the lifetimes it retires. */
export interface Close {
  readonly base: object | undefined;
  readonly publishes: boolean;
  readonly retired: string[];
  /** The version a closing layout hands to the next one. */
  sealed?: object;
}

export const finishCoordinates = CheckpointRows.prototype.finishCoordinates;

export const finish = CheckpointRows.prototype.finish;
