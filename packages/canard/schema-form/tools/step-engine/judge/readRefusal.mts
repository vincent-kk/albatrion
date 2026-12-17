import { FormErrorCode, isJSONSchemaError } from '../../../src/errors/index.ts';

/** Read a construction refusal's stable name without treating an unexpected error as admission. */
export function readRefusal(error: unknown): string | undefined {
  return isJSONSchemaError(error) && error.code === FormErrorCode.UnknownJsonSchema &&
    typeof error.details.refusal === 'string' ? error.details.refusal : undefined;
}

/** Match one schema admission refusal in an assertion. */
export function isRefusal(refusal: string) {
  return (error: unknown): boolean => readRefusal(error) === refusal;
}
