import { FormErrorCode } from '@/schema-form/errors';

import type { ModelAnswer } from '../modelAnswers';
import type { Difference } from './compareReading';

/** Find the report of a missing position alone or among the errors of the same input. */
function holdsMissing(error: unknown): boolean {
  const { code, details } = Object(error) as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  return (
    code === FormErrorCode.InjectTargetMissing ||
    (details?.errors?.some(holdsMissing) ?? false)
  );
}

/**
 * Compare whether an input reports a handler's write to a position no list has.
 * @param missing - The inputs that report one, or undefined when the form does not tell.
 * @param error - The diagnostic of the input.
 * @param index - The input, the load being 0.
 * @returns The difference, if any.
 */
export function compareMissing(
  missing: ModelAnswer['missing'],
  error: unknown,
  index: number,
): Difference | undefined {
  const model = missing?.includes(index);
  const engine = holdsMissing(error);
  if (model === undefined || model === engine) return undefined;
  return { kind: 'different', index, path: 'report', model, engine };
}
