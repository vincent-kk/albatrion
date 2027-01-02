import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import { type FieldNode, buildFieldNodeTree } from '@/schema-form/core/surface';
import type { FormErrorRecord } from '@/schema-form/errors';

import { isNamedError } from './isNamedError';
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
  /** Judges the values when the check asks for it, in place of one that finds nothing and runs after every input. */
  readonly validator?: ReturnType<typeof createTestValidator>;
}

/**
 * Build the form of a model answer without mounting it. Whether a refusal is right is judged with the values, by name and by place
 * (`boundaryAnswers.workload.test.ts`); here a form that does not open is only left out.
 * @param answer - The form; its schema and initial value are copied.
 * @param options - What the check adds.
 * @returns The root, or the name of the refusal of a form that does not open (`readRefusal`); its code where it has no name.
 * @throws An error without a code.
 */
export function openAnswerForm(
  answer: ModelAnswer,
  { createContext, report, validator }: AnswerFormOptions = {},
): FieldNode | string {
  try {
    const root: FieldNode = buildFieldNodeTree({
      jsonSchema: createAnswerSchema(answer) as any,
      defaultValue: structuredClone(answer.initial) as any,
      context: createContext
        ? { ...answer.context, ...createContext(() => root) }
        : answer.context,
      validator: validator ?? createTestValidator(),
      ...(validator && { validationMode: ValidationMode.OnRequest }),
      errorReporter: report && { hasConsumer: () => true, report },
    }) as unknown as FieldNode;
    return root;
  } catch (error) {
    if (!isNamedError(error)) throw error;
    return readRefusal(error) ?? (error as { code: string }).code;
  }
}
