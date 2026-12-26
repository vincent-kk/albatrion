import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  setContext,
} from '@/schema-form/core/surface';
import { applyAndSettle } from './model-answers/applyAndSettle';
import { type ModelAnswer, installAnswerHandlers } from './modelAnswers';

/** What an error of the package carries. */
interface FormFailure {
  readonly code?: string;
  readonly details?: { readonly refusal?: string };
}

/**
 * Build the form of a model answer without mounting it.
 * @param answer - The form; its schema and initial value are copied.
 * @param createContext - Gives more of the form context, with the root for functions that write to the form.
 * @returns The root, or the name of the refusal of a form the engine does not serve; the code of any other error.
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
    const { code, details } = error as FormFailure;
    if (details?.refusal) return details.refusal;
    if (code) return code;
    throw error;
  }
}

/**
 * Run an input and tell how it ended.
 * @param run - Gives the form the input.
 * @param codes - The codes of errors that leave the input applied, as `applyAndSettle` takes them.
 * @returns The code of the error that ended the input; undefined when the input was applied.
 * @throws Any error that is not of the package.
 */
export function readInputFailure(
  run: () => void,
  codes?: readonly string[],
): string | undefined {
  try {
    applyAndSettle(run, codes);
    return undefined;
  } catch (error) {
    const { code } = error as FormFailure;
    if (code) return code;
    throw error;
  }
}
