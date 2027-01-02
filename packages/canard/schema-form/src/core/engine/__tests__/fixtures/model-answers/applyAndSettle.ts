import { FormErrorCode } from '@/schema-form/errors';

/** Diagnostics that leave the input applied. */
export const APPLIED: readonly string[] = [
  FormErrorCode.SharedNodeConflict,
  FormErrorCode.ExpressionThrew,
  FormErrorCode.InjectTargetMissing,
];

/** A nonempty group must consist entirely of such diagnostics. */
function isApplied(error: unknown, codes: readonly string[]): boolean {
  const { code, details } = error as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  if (code === FormErrorCode.MultipleErrors) {
    const errors = details?.errors;
    return !!errors?.length && errors.every((each) => isApplied(each, codes));
  }
  return code !== undefined && codes.includes(code);
}

/**
 * Let the judge read settled values even when an expression threw, types conflicted or a handler wrote past a list.
 * @param run - Gives the form an input.
 * @param codes - The codes of the diagnostics that leave the input applied.
 * @returns The diagnostic, or undefined when the input raised none.
 * @throws Any other error.
 */
export function applyAndSettle(
  run: () => void,
  codes: readonly string[] = APPLIED,
): unknown {
  try {
    run();
  } catch (error) {
    if (!isApplied(error, codes)) throw error;
    return error;
  }
  return undefined;
}
