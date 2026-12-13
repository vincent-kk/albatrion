import type { Operation, Reading, Schema } from '../../../../../src/core/engine/__tests__/step-reference/types.ts';

/** Read one address only while it is live in the reference. */
export type ReadLive = (path: string) => Reading | undefined;

/** Seeded mount data and the next attempt, chosen against live reference readings. */
export interface Workload {
  schema: Schema;
  initial: Extract<Operation, { kind: 'load' }>;
  operation(read: ReadLive): Operation | undefined;
}
