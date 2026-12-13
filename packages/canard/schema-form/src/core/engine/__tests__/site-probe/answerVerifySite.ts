import { verifyTrace } from '../../utils/trace/verifyTrace';
import { noteSiteAnswer } from './noteSiteAnswer';

/**
 * Stand-in for `verifyTrace` at one listed site (the site probe's transform rewrites the call).
 * @param id - The site id
 * @param held - The recorded reads, as passed to `verifyTrace`
 * @param now - The current reads, as passed to `verifyTrace`
 * @returns `verifyTrace(held, now)`, or true when the site is forced
 */
export function answerVerifySite(
  id: string,
  held: readonly unknown[] | undefined,
  now: readonly unknown[] | undefined,
): boolean {
  return noteSiteAnswer(id, verifyTrace(held, now), held === undefined);
}
