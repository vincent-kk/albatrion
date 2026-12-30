import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
import {
  type InputCount,
  type InputMemo,
  createInputMemo,
  keepMemo,
  readMemo,
} from '../../../../../../../../foundations/utils/cache/inputMemo';
import { nameFact } from '../../../../../../../../foundations/utils/cache/nameFact';
import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';

/** How many answers are compared part by part. Two conditions that decide one row after the other give three, and a table costs more. */
const DIRECT_ANSWERS = 3;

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
  type Parts = readonly (object | undefined)[];
  const direct: { readonly parts: Parts; readonly answer: Answer }[] = [];
  let table: InputMemo<Answer> | undefined;
  const keep = (parts: Parts, answer: Answer): Answer => {
    if (!table && direct.length < DIRECT_ANSWERS) {
      direct.unshift({ parts, answer });
      return answer;
    }
    if (!table) {
      table = createInputMemo<Answer>(ANSWERS_LIMIT, inputs);
      for (const met of direct) keepMemo(table, nameParts(met.parts), met.answer);
    }
    keepMemo(table, nameParts(parts), answer);
    return answer;
  };
  return (parts, create) => {
    if (table) return readMemo(table, nameParts(parts)) ?? keep(parts, create());
    const at = direct.findIndex((met) => sameList(met.parts, parts));
    if (at < 0) return keep(parts, create());
    // Rows below one another ask for the same answer in turn, so the last one is compared first.
    if (at > 0) direct.unshift(...direct.splice(at, 1));
    return direct[0].answer;
  };
}

/** Name an answer by the objects it is made of. */
const nameParts = (parts: readonly (object | undefined)[]): string =>
  parts.map(nameFact).join();
