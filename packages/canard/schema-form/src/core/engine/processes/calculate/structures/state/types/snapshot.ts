import type { SNAPSHOT_COLUMNS } from '../constants/snapshotColumns';
import type { FormReading } from './formReading';
import type { OccurrenceTable } from './occurrenceTable';

/** The name of a column the snapshot keeps for itself. */
type SnapshotColumn = (typeof SNAPSHOT_COLUMNS)[number];

/** The form the conditions of a layout step read: the one published last, which shares every other member with the state. */
export type Snapshot = Omit<FormReading, SnapshotColumn> &
  Pick<OccurrenceTable, SnapshotColumn>;
