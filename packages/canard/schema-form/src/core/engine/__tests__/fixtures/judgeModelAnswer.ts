import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import { applyAnswerStep } from './applyAnswerStep';
import { applyAndSettle } from './model-answers/applyAndSettle';
import { compareMissing } from './model-answers/compareMissing';
import {
  type Difference,
  compareReading,
} from './model-answers/compareReading';
import { discardInput } from './model-answers/discardInput';
import { type ModelAnswer, createAnswerSchema } from './modelAnswers';

/** Refusals have a name, while unexpected errors are differences at the input that raised them. */
type Verdict =
  | Difference
  | { kind: 'same' }
  | { kind: 'refused'; refusal: string };

/**
 * Judge a complete record without deriving any expectation from the engine.
 * @param answer - One model reading per input, including the initial load.
 * @returns The first difference, a named refusal, or agreement on every reading.
 */
export function judgeModelAnswer(answer: ModelAnswer): Verdict {
  if (answer.reads.length !== answer.steps.length + 1)
    throw new Error(`Incomplete model answer for ${answer.name}`);
  const give = (run: () => void) =>
    answer.discarded?.includes(index) ? discardInput(run) : applyAndSettle(run);
  let error: unknown;
  let index = 0;
  let isLoading = true;
  try {
    const root = buildFieldNodeTree({
      jsonSchema: createAnswerSchema(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: answer.context,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    error = give(() => mountFieldNode(root));
    isLoading = false;
    for (const expected of answer.reads) {
      if (index > 0)
        error = give(() =>
          applyAnswerStep(root, structuredClone(answer.steps[index - 1]!)),
        );
      const difference =
        compareReading(root, expected, index) ??
        compareMissing(answer.missing, error, index);
      if (difference) return difference;
      index++;
    }
    return { kind: 'same' };
  } catch (cause) {
    const refusal = (cause as { details?: { refusal?: string } })?.details
      ?.refusal;
    if (isLoading && refusal) return { kind: 'refused', refusal };
    const message = cause instanceof Error ? cause.message : String(cause);
    return {
      kind: 'different',
      index,
      path: index ? 'input' : 'load',
      engine: { error: message },
      model: answer.reads[index],
      error: message,
    };
  }
}
