/** One call of a reuse decision in product code: `verifyTrace` or `keepEqualResult`. */
export interface VerificationSite {
  /** Source file, relative to the package's `src` directory. */
  readonly file: string;
  /** One-based line that holds the callee name followed by its argument list. */
  readonly line: number;
  /** The function called there. */
  readonly callee: 'verifyTrace' | 'keepEqualResult';
}

/**
 * Every call of `verifyTrace` and `keepEqualResult` in product code. The site probe instruments
 * exactly these lines and refuses to start when one of them no longer holds its call, or when a
 * product file holds a call that is not listed here.
 */
export const VERIFICATION_SITES: readonly VerificationSite[] = [
  { file: 'core/engine/utils/controls/getCommittedDeclarationKey.ts', line: 18, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/derived/evaluateTupleElement.ts', line: 27, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/derived/evaluateDerived.ts', line: 57, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/graph/applyEquation.ts', line: 76, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/solve/utils/graph/applyEquation.ts', line: 86, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/graph/settleLayout.ts', line: 144, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/graph/settleLayout.ts', line: 145, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/graph/settleLayout/registers/readHeldCertificate.ts', line: 46, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/graph/settleLayout/registers/readHeldCertificate.ts', line: 57, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/selection/agreesWithHeldEvidence.ts', line: 23, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/selection/agreesWithHeldEvidence.ts', line: 27, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/view/collectSolvedView.ts', line: 332, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/rows/CheckpointRows.ts', line: 272, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/readings/readCheckpointScalar.ts', line: 43, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/readings/readCheckpointScalar.ts', line: 46, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/readings/readCheckpointScalar.ts', line: 53, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/projectField.ts', line: 504, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/readCheckpointBranch.ts', line: 74, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/readCheckpointBranch.ts', line: 75, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/readCheckpointBranch.ts', line: 77, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/sources/isCurrentCheckpointSource.ts', line: 19, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/readCheckpointContainer.ts', line: 69, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/readCheckpointContainer.ts', line: 86, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/recipes/repairBranchContributions.ts', line: 37, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/replayCandidateChildren.ts', line: 38, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/replayCandidateChildren.ts', line: 42, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/replayCandidateChildren.ts', line: 46, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/replayCandidateChildren.ts', line: 50, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/candidate/children/replayCandidateChildren.ts', line: 52, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/projectField/sameBranchProof.ts', line: 20, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/recipes/refreshBranchProjection.ts', line: 57, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/projectField/isChildTraceCurrent.ts', line: 21, callee: 'verifyTrace' },
  { file: 'core/engine/settle/solve/utils/projection/projectField/isChildTraceCurrent.ts', line: 27, callee: 'verifyTrace' },
  { file: 'core/engine/settle/publish/utils/readings/readVirtualDefaultValue.ts', line: 28, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/publish/utils/readings/readFieldNodeWatchValues.ts', line: 69, callee: 'keepEqualResult' },
  { file: 'core/engine/settle/publish/utils/readings/readFieldNodeIsDivergent.ts', line: 46, callee: 'verifyTrace' },
  { file: 'core/engine/validation/utils/read/readFieldNodeUnboundErrors.ts', line: 25, callee: 'verifyTrace' },
  { file: 'core/engine/validation/utils/read/readFieldNodeErrors.ts', line: 55, callee: 'verifyTrace' },
];

/**
 * The id under which the probe counts and forces a site.
 * @param site - A listed site
 * @returns `<file>:<line>`, the file relative to `src`
 */
export const readSiteId = (site: VerificationSite): string => `${site.file}:${site.line}`;
