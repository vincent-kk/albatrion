import { FormErrorCode } from '@/schema-form/errors';

/**
 * The codes of a schema that contradicts itself, which the engine refuses when it opens and the model answers all the same: two
 * declarations of one field that always apply state different types, or two branches of a discriminator share a tag.
 */
const CONTRADICTIONS: readonly unknown[] = [
  FormErrorCode.SharedNodeKindConflict,
  FormErrorCode.AllOfTypeRedefinition,
  FormErrorCode.DiscriminatorMismatch,
];

/**
 * The codes of a schema that breaks a rule for authors which the model does not check: a field or an alternative without a type
 * that anything determines, and a `terminal` option on a type that has no choice.
 */
const BROKEN_RULES: readonly unknown[] = [
  FormErrorCode.UnknownJsonSchema,
  FormErrorCode.TerminalOptionUnsupported,
];

/**
 * Name the reason why a form does not open, for a form the engine does not serve yet and for a schema that contradicts itself or
 * breaks a rule for authors.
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
  const isNamed = CONTRADICTIONS.includes(code) || BROKEN_RULES.includes(code);
  return details?.refusal ?? (isNamed ? specific : undefined);
}
