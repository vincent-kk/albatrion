import type { ProjectedField } from '../../types/projectedField';

/** Selected occurrence access pinned to one interval and one projected version. */
export interface BorrowedRunReading {
  readonly from: number;
  readonly until: number;
  readonly read: (position: number) => ProjectedField | undefined;
}
