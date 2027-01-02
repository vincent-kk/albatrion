import type { HeldVerdict } from '../../../../structures/record';
import { pruneVerdictPlace } from './pruneVerdictPlace';

/**
 * Take the issues that have ended out of everything the form keeps.
 * @param verdict - What the form keeps.
 */
export const dropEndedIssues = (verdict: HeldVerdict): void => {
  const effectiveIssues = verdict.effectiveIssues.filter(
    ({ isEffective }) => isEffective,
  );
  const latestIssues = verdict.latestIssues.filter(({ isLatest }) => isLatest);
  if (
    effectiveIssues.length === verdict.effectiveIssues.length &&
    latestIssues.length === verdict.latestIssues.length
  )
    return;
  verdict.effectiveIssues = effectiveIssues;
  verdict.latestIssues = latestIssues;
  pruneVerdictPlace(verdict.root);
};
