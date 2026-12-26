import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  setContext,
} from '@/schema-form/core/surface';
import { FormErrorCode, type FormErrorRecord } from '@/schema-form/errors';

import { APPLIED, applyAndSettle } from './model-answers/applyAndSettle';
import { type ModelAnswer, installAnswerHandlers } from './modelAnswers';

/** What a check adds to a form it opens. */
export interface AnswerFormOptions {
  /** Gives more of the form context, with the root for functions that write to the form. */
  readonly createContext?: (
    root: FieldNode,
  ) => Readonly<Record<string, unknown>>;
  /** Receives every error and warning the form reports. */
  readonly report?: (record: FormErrorRecord) => void;
}

/**
 * Build the form of a model answer without mounting it.
 * @param answer - The form; its schema and initial value are copied.
 * @param options - What the check adds.
 * @returns The root, or the name of the refusal of a form the engine does not serve.
 * @throws Any other error.
 */
export function openAnswerForm(
  answer: ModelAnswer,
  { createContext, report }: AnswerFormOptions = {},
): FieldNode | string {
  try {
    const root = buildFieldNodeTree({
      jsonSchema: installAnswerHandlers(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: answer.context,
      validator: createTestValidator(),
      errorReporter: report && { hasConsumer: () => true, report },
    }) as unknown as FieldNode;
    if (createContext)
      // A form that never settles is discarded here, and the load that follows discards it again.
      applyAndSettle(
        () => setContext(root, { ...answer.context, ...createContext(root) }),
        [...APPLIED, FormErrorCode.BudgetExceeded],
      );
    return root;
  } catch (error) {
    const { details } = error as { details?: { refusal?: string } };
    if (!details?.refusal) throw error;
    return details.refusal;
  }
}
