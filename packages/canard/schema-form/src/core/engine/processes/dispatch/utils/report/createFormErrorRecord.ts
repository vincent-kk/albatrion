import type { Fn, OmitPartial, Optional } from '@aileron/declare';

import {
  FORM_ERROR_LEVEL_ERROR,
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_LOAD,
} from '@/schema-form/constants/formError';
import {
  ERROR_CODE_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/errorFormatting';

import {
  JSONSchemaError,
  isFormErrorCode,
  isFormWarningCode,
} from '../../../../../../errors';
import type {
  FormErrorRecord,
  FormRecordCode,
  PendingFormErrorRecord,
} from '../../../../../../errors';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';

/**
 * Format one observed occurrence only when a consumer is present.
 * @param consumed - Whether this event can reach a reporter
 * @param code - Full group-qualified diagnostic code for the occurrence
 * @param level - Error or warning severity
 * @param format - Deferred message formatter
 * @param fields - Optional location, details, original error and operation origin
 * @returns The formatted record, or no allocation without a consumer
 */
export function createFormErrorRecord(
  consumed: boolean,
  code: FormRecordCode,
  level: FormErrorRecord['level'],
  format: Fn<[], string>,
  fields: OmitPartial<FormErrorRecord, 'code' | 'level' | 'message'> &
    Pick<FormErrorRecord, 'origin'>,
): Optional<FormErrorRecord>;
/**
 * Format a queued occurrence whose enclosing operation will supply its origin.
 * @param consumed - Whether the occurrence can reach a reporter
 * @param code - Full group-qualified diagnostic code for the occurrence
 * @param level - Error or warning severity
 * @param format - Deferred formatter, called only when consumed
 * @param fields - Optional location, details, original error and origin
 * @returns A pending record, or undefined without a consumer
 */
export function createFormErrorRecord(
  consumed: boolean,
  code: FormRecordCode,
  level: FormErrorRecord['level'],
  format: Fn<[], string>,
  fields?: OmitPartial<PendingFormErrorRecord, 'code' | 'level' | 'message'>,
): Optional<PendingFormErrorRecord>;
/**
 * Convert the blueprint's diagnostic data into the same record shape after collection.
 * @param consumed - Whether the analyzed event has a consumer
 * @param diagnostic - Collector's authored error or warning data
 * @param error - Original static failure, if analysis threw one
 * @returns One record with the original error and details reference
 */
export function createFormErrorRecord(
  consumed: boolean,
  diagnostic: BlueprintDiagnostic,
  error?: unknown,
): Optional<FormErrorRecord>;
export function createFormErrorRecord(
  consumed: boolean,
  code: FormRecordCode | BlueprintDiagnostic,
  levelOrError?: FormErrorRecord['level'] | unknown,
  format?: Fn<[], string>,
  fields?: OmitPartial<PendingFormErrorRecord, 'code' | 'level' | 'message'>,
): Optional<PendingFormErrorRecord> {
  if (!consumed) return undefined;
  if (typeof code === 'string') {
    if ((levelOrError !== FORM_ERROR_LEVEL_ERROR && levelOrError !== FORM_ERROR_LEVEL_WARNING) || !format)
      return undefined;
    return { level: levelOrError, code, message: format(), ...fields };
  }
  const known =
    code.level === FORM_ERROR_LEVEL_ERROR
      ? isFormErrorCode(code.code)
      : isFormWarningCode(code.code);
  if (!known) return undefined;
  const error = levelOrError;
  const message =
    error instanceof Error
      ? error.message
      : code.code.slice(code.code.indexOf(ERROR_CODE_SEPARATOR) + 1) + ' at ' + code.schemaPath;
  const details =
    error instanceof JSONSchemaError ? error.details : { ...code.details };
  if (code.level === FORM_ERROR_LEVEL_ERROR)
    return {
      level: FORM_ERROR_LEVEL_ERROR,
      code: code.code,
      message,
      schemaPath: code.schemaPath,
      details,
      error,
      origin: FORM_ERROR_ORIGIN_LOAD,
    };
  return {
    level: FORM_ERROR_LEVEL_WARNING,
    origin: FORM_ERROR_ORIGIN_LOAD,
    code: code.code,
    message,
    schemaPath: code.schemaPath,
    details,
  };
}
