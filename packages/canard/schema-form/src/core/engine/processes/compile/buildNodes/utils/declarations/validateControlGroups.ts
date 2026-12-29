import { isArray } from '@winglet/common-utils/filter';

import {
  CHILD_CONTROL_KEYS,
  RESERVED_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { FormErrorCode } from '../../../../../../../errors';
import { SCHEMA_GROUP } from '../../../../../foundations/constants/schemaGroup';
import type { AnalysisContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { validateControlValue } from './validateControlValue';
import { isControlFieldsEntry } from './validateControlGroups/isControlFieldsEntry';

/**
 * Validate the closed executable controls namespace at an authored position.
 * @param context - Error collector and authored root
 * @param schema - Schema whose controls belong to this position
 * @param schemaPath - Original diagnostic location
 * @param allowed - The keys this position may state: every one for a field and its fragments, fewer for an entry of `fields`
 * @returns Nothing; malformed extension declarations throw a schema error
 */
export const validateControlGroups = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
  allowed: readonly string[] = RESERVED_CONTROL_KEYS,
): void => {
  const record = readSchemaObject(schema);
  const controls = record.controls;
  if (controls !== undefined) {
    const group = SCHEMA_GROUP.controls;
    if (!controls || typeof controls !== 'object' || isArray(controls))
      throwBlueprintError(
        FormErrorCode.InvalidControlShape,
        appendSegment(schemaPath, group),
        { group, key: group, expected: SCHEMA_TYPE_OBJECT },
        context.options,
      );
    for (const key of Object.keys(controls)) {
      if (!allowed.includes(key))
        throwBlueprintError(
          FormErrorCode.UnknownGroupKey,
          appendSegment(appendSegment(schemaPath, group), key),
          { group, key },
          context.options,
        );
    }
    for (const key of RESERVED_CONTROL_KEYS)
      validateControlValue(context, key, controls[key], schemaPath);
  }
  if (controls?.fields !== undefined) {
    const controlFields = controls.fields;
    for (let index = 0, limit = controlFields.length; index < limit; index++) {
      if (!(index in controlFields)) continue;
      const entry: any = controlFields[index];

      const path = appendSegment(
        appendSegment(
          appendSegment(schemaPath, SCHEMA_GROUP.controls),
          CONTROL_KEY.fields,
        ),
        index,
      );
      if (!isControlFieldsEntry(entry)) {
        throwBlueprintError(
          FormErrorCode.InvalidControlShape,
          path,
          {
            group: SCHEMA_GROUP.controls,
            key: CONTROL_KEY.fields,
            expected: '{ targets: string[], controls? }',
          },
          context.options,
        );
      }
      validateControlGroups(
        context,
        { controls: entry.controls },
        path,
        CHILD_CONTROL_KEYS,
      );
    }
  }
};
