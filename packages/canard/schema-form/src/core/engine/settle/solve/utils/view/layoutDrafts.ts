import type { LayoutEquationResult } from '../../types/equationResult';
import type { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';
import type { CheckpointReadings } from './CheckpointReadings';

/** Private layout ownership until the result's solved view selects its pages. */
export const layoutDrafts = new WeakMap<LayoutEquationResult, {
  readonly rows: CheckpointRows;
  readonly selectReadings?: (readings: CheckpointReadings) => void;
}>();
