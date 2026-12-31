import type { VerdictPlace } from '../../../../structures/record';
import { listHeldIssues } from './listHeldIssues';

/**
 * End the verdict of a place and of all places below it. That a validation was asked for them stays known.
 * @param place - The place. Its issues are marked, and nobody shows them; `dropEndedIssues` takes them out.
 */
export const endVerdict = (place: VerdictPlace): void => {
  for (const issue of listHeldIssues(place)) issue.isEnded = true;
};
