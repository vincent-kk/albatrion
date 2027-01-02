/** Time allowed for one synchronous side of a replay boundary. */
export const operationTimeoutMs = 2_000;

/** Startup and total execution limit of the isolated Vitest process. */
export const processTimeoutMs = 45_000;

/** The outer test allows the process to terminate and report its cause. */
export const replayTestTimeoutMs = 55_000;

/** A boundary announced before synchronous code begins on either side. */
export type ReportBoundary = (
  form: string,
  operation: number,
  phase: 'construction' | 'engine' | 'reference' | 'observation',
) => void;
