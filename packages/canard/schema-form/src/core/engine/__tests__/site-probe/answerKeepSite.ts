import { noteSiteAnswer } from './noteSiteAnswer';

/**
 * Stand-in for `keepEqualResult` at one listed site (the site probe's transform rewrites the call).
 * The equality is evaluated whenever a result is kept, forced or not, so the count of false
 * answers is the site's own.
 * @param id - The site id
 * @param kept - Result returned before; absent when nothing is kept
 * @param computed - Result just recomputed
 * @param equal - Equality of a kept and a computed result
 * @returns What `keepEqualResult` returns, or `kept` whenever it is defined and the site is forced
 */
export function answerKeepSite<Result>(
  id: string,
  kept: Result | undefined,
  computed: Result,
  equal: (kept: Result, computed: Result) => boolean,
): Result {
  if (kept === undefined) {
    noteSiteAnswer(id, false, true);
    return computed;
  }
  return noteSiteAnswer(id, equal(kept, computed), false) ? kept : computed;
}
