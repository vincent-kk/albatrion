import { FormErrorCode } from '@/schema-form/errors';

/**
 * The codes of a schema in which two declarations of one field that always apply state different types. The model shows such a
 * field without a value; the engine refuses the schema when it opens.
 */
const CONTRADICTIONS: readonly unknown[] = [
  FormErrorCode.SharedNodeKindConflict,
  FormErrorCode.AllOfTypeRedefinition,
];

/**
 * Name the reason why a form does not open, for a form the engine does not serve yet and for a schema that contradicts itself.
 * `boundaryAnswers.workload.test.ts` counts the forms by these names.
 * @param error - What opening the form threw.
 * @returns The name; undefined for any other error.
 */
export function readRefusal(error: unknown): string | undefined {
  const { specific, code, details } = (error ?? {}) as {
    specific?: string;
    code?: string;
    details?: { refusal?: string };
  };
  return details?.refusal ?? (CONTRADICTIONS.includes(code) ? specific : undefined);
}
