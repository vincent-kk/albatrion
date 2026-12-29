/** How many answers a selector keeps: enough for conditions that turn and come back, whatever number of states they have. */
export const RECENT_ANSWERS = 8;

/**
 * Give the kept answer that is equal, so that equal facts are one object, and keep the latest answers alone. Conditions of the
 * outside have a multitude of states, and a form lives through many of them.
 * @param recent - The answers kept so far, the latest first; changes its order and its length.
 * @param isEqual - Tells whether a kept answer is the one asked for.
 * @param create - Makes the answer when none is.
 */
export function reuseRecent<Answer>(
  recent: Answer[],
  isEqual: (kept: Answer) => boolean,
  create: () => Answer,
): Answer {
  const at = recent.findIndex(isEqual);
  if (at === 0) return recent[0];
  const answer = at < 0 ? create() : recent[at];
  if (at > 0) recent.splice(at, 1);
  recent.unshift(answer);
  if (recent.length > RECENT_ANSWERS) recent.pop();
  return answer;
}
