import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { type FieldNode, buildFieldNodeTree } from '@/schema-form/core/surface';
import type { FormErrorRecord } from '@/schema-form/errors';

import { type ModelAnswer, createAnswerSchema } from './modelAnswers';
import { readRefusal } from './readRefusal';

/** What a check adds to a form it opens. */
export interface AnswerFormOptions {
  /** Gives more of the form context. Its functions can read the root when an expression calls them, not before. */
  readonly createContext?: (
    readRoot: () => FieldNode,
  ) => Readonly<Record<string, unknown>>;
  /** Receives every error and warning the form reports. */
  readonly report?: (record: FormErrorRecord) => void;
}

/**
 * Build the form of a model answer without mounting it.
 * @param answer - The form; its schema and initial value are copied.
 * @param options - What the check adds.
 * @returns The root, or the name of the refusal of a form that does not open (`readRefusal`).
 * @throws Any other error.
 */
export function openAnswerForm(
  answer: ModelAnswer,
  { createContext, report }: AnswerFormOptions = {},
): FieldNode | string {
  try {
    const root: FieldNode = buildFieldNodeTree({
      jsonSchema: createAnswerSchema(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: createContext
        ? { ...answer.context, ...createContext(() => root) }
        : answer.context,
      validator: createTestValidator(),
      errorReporter: report && { hasConsumer: () => true, report },
    }) as unknown as FieldNode;
    return root;
  } catch (error) {
    const refusal = readRefusal(error);
    if (!refusal) throw error;
    return refusal;
  }
}
