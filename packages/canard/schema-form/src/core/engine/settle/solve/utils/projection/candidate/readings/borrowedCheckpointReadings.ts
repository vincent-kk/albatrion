import type { FieldReading } from '../../../../../types/solvedState';
import type { ProjectedField } from '../../../../types/projectedField';

/** Maps a borrowed scalar projection to its certified local reading until publication. */
export const borrowedCheckpointReadings = new WeakMap<ProjectedField, FieldReading>();
