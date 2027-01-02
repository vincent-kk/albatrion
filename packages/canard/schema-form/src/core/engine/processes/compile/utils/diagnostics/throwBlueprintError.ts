import type { Dictionary } from '@aileron/declare';

import { JSONSchemaError } from '@/schema-form/errors';
import type { JSONSchemaErrorCode } from '@/schema-form/errors';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { FORM_ERROR_LEVEL_ERROR } from '@/schema-form/constants/formError';
import {
  ERROR_CODE_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/errorFormatting';

import type { BlueprintOptions } from '../../../../structures/blueprint';

/**
 * Report and throw a path-aware schema failure without rendering its presentation.
 * @param code - Schema error code; the message names its bare part
 * @param schemaPath - Authored location responsible for the failure
 * @param details - Code-specific diagnostic payload
 * @param options - Optional diagnostic consumer
 * @returns Never; construction cannot continue with the invalid schema
 */
export const throwBlueprintError: (
  code: JSONSchemaErrorCode,
  schemaPath: string,
  details?: Dictionary<unknown>,
  options?: Pick<BlueprintOptions, 'collect'>,
) => never = (
  code: JSONSchemaErrorCode,
  schemaPath: string,
  details: Dictionary<unknown> = {},
  options?: Pick<BlueprintOptions, 'collect'>,
): never => {
  options?.collect?.({ code, level: FORM_ERROR_LEVEL_ERROR, schemaPath, details });
  throw new JSONSchemaError(
    code,
    `${details.refusal ?? code.slice(code.indexOf(ERROR_CODE_SEPARATOR) + 1)} at ${schemaPath || $.Fragment}; ${details.guidance ?? 'check the authored schema'}`,
    { schemaPath, ...details },
  );
};
