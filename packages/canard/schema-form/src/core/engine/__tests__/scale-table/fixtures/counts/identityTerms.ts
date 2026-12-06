/** Work rule I2 bounds, counted per measured operation. */
export interface IdentityTermCounts {
  /** projectChild calls a checkpoint branch's readField makes because it needs the current rank (readCheckpointBranch.ts). */
  checkpointBranchReprojections: number;
  /** bindNativeInputs results that hold a native type or rank input. */
  nativeInputsStored: number;
  /** bindNativeInputs calls that return a row other than the one called. */
  nativeRowRewrites: number;
  /** readNativePublicationInputs calls that return a native publication record. */
  nativePublicationRecords: number;
  /** readBorrowedPublishedField calls that rebuild the reading instead of keeping the prior one. */
  borrowedFactRebuilds: number;
  /** sameCompoundValuePages calls that find the pages different (the reference test stays there). */
  compoundPageMisses: number;
  /** Elements sameIdentityContainer compares after the same-object test failed (rule I2's fallback). */
  containerElementsCompared: number;
}

/** A frame of the checkpoint branch probe: a branch's readField, or a call that is not one. */
interface BranchFrame {
  readonly isBranch: boolean;
  /** Set once readField read a scalar; only its fallback projects a child after that. */
  hasReadScalar: boolean;
}

/** The measurement in progress, if any, and the checkpoint branch probe's call stack. */
export const identityTerms: {
  current?: IdentityTermCounts;
  /** Set by a test that measures one operation itself, outside measureScenario's measured window. */
  isMeasuringDirectly?: boolean;
  readonly frames: BranchFrame[];
} = { frames: [] };

/**
 * Fresh counts for one measurement.
 * @returns Every counter at zero.
 */
export function createIdentityTermCounts(): IdentityTermCounts {
  return {
    checkpointBranchReprojections: 0, nativeInputsStored: 0, nativeRowRewrites: 0,
    nativePublicationRecords: 0, borrowedFactRebuilds: 0, compoundPageMisses: 0, containerElementsCompared: 0,
  };
}

/**
 * The counts to add to, while an operation is measured: inside measureScenario's measured operation, or while a test
 * measures one operation directly.
 * @param isMeasuringScenario - Whether measureScenario's measured operation is running
 * @returns The counts, or undefined outside a measured operation
 */
export function readIdentityCounts(isMeasuringScenario: boolean): IdentityTermCounts | undefined {
  return isMeasuringScenario || identityTerms.isMeasuringDirectly ? identityTerms.current : undefined;
}
