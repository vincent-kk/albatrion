import { isArray } from '@winglet/common-utils/filter';

import {
  FormErrorCode,
  isJSONSchemaError,
  isSchemaFormError,
} from '@/schema-form/errors';

/** Captured synchronous control flow, including an explicitly thrown undefined. */
type BoundaryExit =
  | { readonly threw: false }
  | { readonly threw: true; readonly error: EscapedFailure };

/** Stable public transport data observed on the engine side of a boundary. */
type EscapedFailure =
  | { readonly code: string; readonly errors?: readonly EscapedFailure[] }
  | { readonly name: string; readonly message: string }
  | { readonly value: unknown };

/**
 * Invoke a binding and retain synchronous transport independently of diagnostic reports.
 * @param invoke - One public call with any return value ignored.
 * @returns Tagged normal return or captured exception.
 */
export function observeBoundaryExit(invoke: () => void): BoundaryExit {
  try {
    invoke();
    return { threw: false };
  } catch (cause) {
    return { threw: true, error: readEscapedFailure(cause) };
  }
}

/** Encode a known domain issue, an ordinary Error or an arbitrary thrown value. */
function readEscapedFailure(value: unknown): EscapedFailure {
  if (isSchemaFormError(value) || isJSONSchemaError(value)) {
    const errors =
      value.code === FormErrorCode.MultipleErrors && value.details.errors;
    return {
      code: value.code,
      ...(isArray(errors) && { errors: errors.map(readEscapedFailure) }),
    };
  }
  return value instanceof Error
    ? { name: value.name, message: value.message }
    : { value };
}
