import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
import {
  type InputCount,
  createInputMemo,
  keepMemo,
  readMemo,
} from '../../../../../../../../foundations/utils/cache/inputMemo';

/**
 * Create what gives equal facts as one object, for the answers of a selector that are not forgotten yet (`InputMemo`). All lists of
 * one template share a selector, so it keeps whatever they need in one input, as the selections of an address do. Conditions of
 * the outside have a multitude of states, and a form lives through many of them, so it does not keep all.
 * @param inputs - The inputs of the form.
 * @returns A function from what an answer is made of to the answer. Answers of the same objects at the same places are one;
 *   `create` makes the first one.
 */
export function createKeptAnswers<Answer extends object>(
  inputs: InputCount,
): (
  parts: readonly (object | undefined)[],
  create: () => Answer,
) => Answer {
  const answers = createInputMemo<Answer>(ANSWERS_LIMIT, inputs);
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
    const held = readMemo(answers, key);
    if (held) return held;
    const answer = create();
    keepMemo(answers, key, answer);
    return answer;
  };
}
