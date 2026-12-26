import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  setContext,
} from '@/schema-form/core/surface';

import { type ModelAnswer, installAnswerHandlers } from './modelAnswers';

/**
 * Build the form of a model answer without mounting it.
 * @param answer - The form; its schema and initial value are copied.
 * @param createContext - Gives more of the form context, with the root for functions that write to the form.
 * @returns The root, or the name of the refusal of a form the engine does not serve.
 * @throws Any other error.
 */
export function openAnswerForm(
  answer: ModelAnswer,
  createContext?: (root: FieldNode) => Readonly<Record<string, unknown>>,
): FieldNode | string {
  try {
    const root = buildFieldNodeTree({
      jsonSchema: installAnswerHandlers(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: answer.context,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    if (createContext)
      setContext(root, { ...answer.context, ...createContext(root) });
    return root;
  } catch (error) {
    const { details } = error as { details?: { refusal?: string } };
    if (!details?.refusal) throw error;
    return details.refusal;
  }
}
