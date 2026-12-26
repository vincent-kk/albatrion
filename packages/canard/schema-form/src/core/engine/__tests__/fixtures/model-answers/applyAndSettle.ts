import { FormErrorCode } from '@/schema-form/errors';

/** A nonempty group must consist entirely of diagnostics that leave the input applied. */
function isApplied(error: unknown): boolean {
  const { code, details } = error as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  if (code === FormErrorCode.MultipleErrors) {
    const errors = details?.errors;
    return !!errors?.length && errors.every(isApplied);
  }
  return (
    code === FormErrorCode.SharedNodeConflict ||
    code === FormErrorCode.ExpressionThrew
  );
}

/** Let the judge read settled values even when an expression threw or types conflicted. */
export function applyAndSettle(run: () => void): void {
  try {
    run();
  } catch (error) {
    if (!isApplied(error)) throw error;
  }
}
