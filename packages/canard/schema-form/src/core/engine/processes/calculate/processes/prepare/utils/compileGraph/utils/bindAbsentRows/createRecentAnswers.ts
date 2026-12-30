import { RECENT_LIMIT } from '../../../../../../../../foundations/constants/recentLimit';
import {
  createRecentMap,
  keepRecent,
  readRecent,
} from '../../../../../../../../foundations/utils/cache/recentMap';

/**
 * Create what gives equal facts as one object, for the latest answers of a selector (`RECENT_LIMIT`). All lists of one template
 * share a selector, so it keeps the answers of as many rows together as the selections of an address do. Conditions of the
 * outside have a multitude of states, and a form lives through many of them, so it does not keep all.
 * @returns A function from what an answer is made of to the answer. Answers of the same objects at the same places are one;
 *   `create` makes the first one.
 */
export function createRecentAnswers<Answer extends object>(): (
  parts: readonly (object | undefined)[],
  create: () => Answer,
) => Answer {
  const answers = createRecentMap<string, Answer>(RECENT_LIMIT);
  const numbers = new WeakMap<object, number>();
  let count = 0;
  const readNumber = (part: object | undefined): number => {
    if (!part) return 0;
    const number = numbers.get(part) ?? ++count;
    numbers.set(part, number);
    return number;
  };
  return (parts, create) => {
    const key = parts.map(readNumber).join();
    const held = readRecent(answers, key);
    if (held) return held;
    const answer = create();
    keepRecent(answers, key, answer);
    return answer;
  };
}
