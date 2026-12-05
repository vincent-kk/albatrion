/** Reach and materialization work attributed to one caller write. */
export interface ReachedViewCounts {
  pops: number;
  traversalOpens: number;
  unchangedSiblings: number;
  nativeOutputOpens: number;
  nativePagedOpens: number;
  shiftedRows: number;
  fullEnqueue: number;
  openingSlotChecks: number;
  terminalSlotChecks: number;
  replacedContainerKeyChecks: number;
  successChecks: number;
  borrowedRuns: number;
  borrowedRows: number;
  borrowedReadingChecks: number;
  reboundReadings: number;
  observationChildOpens: number;
}

/** Test-only taps shared by the installed fixture and the instrumented engine. */
export const reachedViewTrialState: {
  current?: ReachedViewCounts;
  nativeDepth: number;
  observationDepth: number;
  reached: readonly (readonly (string | number)[])[];
} = { nativeDepth: 0, observationDepth: 0, reached: [] };
