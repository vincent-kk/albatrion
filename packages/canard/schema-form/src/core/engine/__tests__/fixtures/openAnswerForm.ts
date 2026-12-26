import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  setContext,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { type ModelAnswer, installAnswerHandlers } from './modelAnswers';

/** What an error of the package carries. */
interface FormFailure {
  readonly code?: string;
  readonly details?: {
    readonly refusal?: string;
    readonly errors?: readonly unknown[];
  };
}

/**
 * Build the form of a model answer without mounting it.
 * @param answer - The form; its schema and initial value are copied.
 * @param createContext - Gives the form context, with the root for functions that write to the form.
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
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    if (createContext) setContext(root as any, createContext(root));
    return root;
  } catch (error) {
    const { code, details } = error as FormFailure;
    if (details?.refusal) return details.refusal;
    if (code) return code;
    throw error;
  }
}

/**
 * Run an input. Some errors only report what happened to an input that is applied, so they are no failure.
 * @param run - Gives the form the input.
 * @param reports - The codes of such errors: a conflict of types by default.
 * @returns The code of the error that ended the input; undefined when the input was applied.
 * @throws Any error that is not of the package.
 */
export function readInputFailure(
  run: () => void,
  reports: readonly string[] = [FormErrorCode.SharedNodeConflict],
): string | undefined {
  try {
    run();
    return undefined;
  } catch (error) {
    if (isReport(error, reports)) return undefined;
    const { code } = error as FormFailure;
    if (code) return code;
    throw error;
  }
}

/** Tell whether an error, or every one it gathers, has one of the codes. */
function isReport(error: unknown, codes: readonly string[]): boolean {
  const { code, details } = error as FormFailure;
  if (code === FormErrorCode.MultipleErrors)
    return details?.errors?.every((each) => isReport(each, codes)) === true;
  return code !== undefined && codes.includes(code);
}
