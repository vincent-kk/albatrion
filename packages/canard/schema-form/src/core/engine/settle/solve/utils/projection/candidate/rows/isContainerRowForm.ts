import type { ProjectedField } from '../../../../types/projectedField';
import type { CheckpointRow } from './CheckpointRow';
import { OccurrenceFlag } from './CheckpointRow';

/**
 * Decide, when a reading is published to a row, whether `readCheckpointContainer` can rebuild the
 * published projection from the row's grouped public range and that reading. Its clauses are the whole
 * condition; a row that is reused later reads the stored answer and tests no current data again.
 * @param field - The projection whose reading is published
 * @param row - The row the reading is attached to, with the geometry its projection recorded
 * @returns True when a live projection recorded the row's geometry without latent children, and the
 * published projection is a live object or array branch grouped there without transient inputs
 */
export function isContainerRowForm(field: ProjectedField, row: CheckpointRow): boolean {
  const { publicChildren } = row;
  const branch = typeof publicChildren === 'object' && 'branch' in publicChildren
    ? publicChildren.branch : undefined;
  return (row.flags & OccurrenceFlag.Live) !== 0 && !(row.flags & OccurrenceFlag.AlternateChildren) &&
    field.isLive && field.strategy === 'branch' && !!branch &&
    !branch.hasTransientInputs && (branch.shape.isObjectBranch || branch.shape.isArrayBranch);
}
