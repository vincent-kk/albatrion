import type { buildGrowth } from './buildGrowth';
import type { WorkCounts } from './counts/counts';
import { scaleWidths } from './scaleWidths';

/** Sizes used by the normal unit project and its bounded PR profile. */
export const sizes =
  process.env.SCHEMA_FORM_TEST_PROFILE === 'pr' ? [64, 256] : scaleWidths;

/** Completed pairs and size caps are recorded independently of each other. */
export type Cell =
  | { size: number; counts: WorkCounts }
  | {
      size: number;
      status: 'over the time cap' | 'not attempted after time cap';
      largestCompletedSize: number | null;
    };

/** Final tables keyed by operation for machine-readable export. */
export const tables: Record<
  string,
  { description: string; cells: Cell[]; growth: ReturnType<typeof buildGrowth> }
> = {};
