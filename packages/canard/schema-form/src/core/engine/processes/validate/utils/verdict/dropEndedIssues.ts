import type { HeldIssue, HeldVerdict } from '../../../../structures/record';
import { pruneVerdictPlace } from './pruneVerdictPlace';

/** Whether the verdict of the place of an issue goes on. */
const isInForce = ({ isEnded }: HeldIssue): boolean => !isEnded;

/**
 * Take the issues whose verdict has ended out of everything the form keeps.
 * @param verdict - What the form keeps.
 */
export const dropEndedIssues = (verdict: HeldVerdict): void => {
  const { root, effectiveIssues, latestIssues } = verdict;
  if (effectiveIssues.every(isInForce) && latestIssues.every(isInForce)) return;
  verdict.effectiveIssues = effectiveIssues.filter(isInForce);
  verdict.latestIssues = latestIssues.filter(isInForce);
  pruneVerdictPlace(root, isInForce);
};
