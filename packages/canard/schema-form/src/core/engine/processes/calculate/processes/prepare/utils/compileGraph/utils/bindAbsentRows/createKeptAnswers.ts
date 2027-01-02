import type { Nullable, Optional } from '@aileron/declare';

import { ANSWERS_LIMIT } from '../../../../../../../../foundations/constants/answersLimit';
import { type InputCount, type InputMemo } from '../../../../../../../../foundations/types/inputMemo';
import { createInputMemo } from '../../../../../../../../foundations/utils/cache/createInputMemo';
import { keepMemo } from '../../../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../../../foundations/utils/cache/readMemo';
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
  parts: readonly Optional<Nullable<object>>[],
  create: () => Answer,
) => Answer {
  type Parts = readonly Optional<Nullable<object>>[];
  const direct: { readonly parts: Parts; readonly answer: Answer }[] = [];
  let table: InputMemo<Answer> | undefined;
  const keep = (parts: Parts, answer: Answer): Answer => {
    if (!table && direct.length < DIRECT_ANSWERS) {
      // The newest is asked for most, so it is compared first. The order never follows the use: all forms of a template share it, and
      // each has to make the same calls for the same input.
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
    const held = table
      ? readMemo(table, nameParts(parts))
      : direct.find((met) => sameList(met.parts, parts))?.answer;
    return held ?? keep(parts, create());
  };
}

/** Name an answer by the objects it is made of. */
const nameParts = (parts: readonly Optional<Nullable<object>>[]): string =>
  parts.map(nameFact).join();
