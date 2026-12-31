import type { HeldIssue } from '../../../../structures/record';

/**
 * End what was said of some places. That a validation was asked for them stays known.
 * @param issues - The issues. Nobody shows them any more, and `dropEndedIssues` takes them out.
 */
export const endVerdict = (issues: Iterable<HeldIssue>): void => {
  for (const issue of issues) {
    issue.isEffective = false;
    issue.isLatest = false;
  }
};
