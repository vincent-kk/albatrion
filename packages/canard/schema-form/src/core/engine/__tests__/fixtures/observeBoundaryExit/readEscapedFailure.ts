import { isArray } from '@winglet/common-utils/filter';

import {
  FormErrorCode,
  isJSONSchemaError,
  isSchemaFormError,
} from '@/schema-form/errors';

/** Stable public transport data observed on the engine side of a boundary. */
type EscapedFailure =
  | { readonly code: string; readonly errors?: readonly EscapedFailure[] }
  | { readonly name: string; readonly message: string }
  | { readonly value: unknown };

/**
 * Encode a domain issue, an ordinary Error or an arbitrary thrown value.
 * @param value - The exception caught at a synchronous boundary.
 * @returns Its code, error details or literal value, including nested exceptions in order.
 */
export function readEscapedFailure(value: unknown): EscapedFailure {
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
