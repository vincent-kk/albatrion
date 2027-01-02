import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment, JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import { FormErrorCode } from '../../../../../../../../errors';
import type { AnalysisContext, MutableNode } from '../../../../types/analysis';
import type { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';

/**
 * Read the member names of one virtual group and check them against the object's real properties.
 * @param context - Construction state with the diagnostic policy
 * @param host - Object whose real children are complete
 * @param name - Authored name of the group
 * @param schema - Authored group entry
 * @param schemaPath - Location of the entry
 * @returns The authored member list
 * @throws For a list that is not distinct names of real properties, a group named like a real property, or a default of another length
 */
export const readVirtualFields = (
  context: AnalysisContext,
  host: MutableNode,
  name: string,
  schema: ReturnType<typeof readSchemaObject>,
  schemaPath: string,
): readonly string[] => {
  const fields = schema.fields;
  if (
    !isArray(fields) ||
    !fields.every((field) => typeof field === 'string') ||
    !fields.every((field, index) => fields.indexOf(field) === index)
  ) {
    throwBlueprintError(
      FormErrorCode.VirtualFieldsNotValid,
      schemaPath,
      { fields },
      context.options,
    );
  }
  for (const field of fields) {
    if (
      !host.childEntries.some(
        (edge) => edge.name === field && edge.node.kind !== NODE_TYPE_VIRTUAL,
      )
    ) {
      throwBlueprintError(
        FormErrorCode.VirtualFieldsNotInProperties,
        schemaPath,
        { field },
        context.options,
      );
    }
  }
  for (const edge of host.childEntries) {
    if (edge.name !== name || edge.node.kind === NODE_TYPE_VIRTUAL) continue;
    throwBlueprintError(
      FormErrorCode.VirtualNameConflict,
      schemaPath,
      {
        name,
        path: host.path,
        guidance: `Virtual group "${name}" has the name of a real property of the object at ${host.path || $.Separator}; rename the group.`,
      },
      context.options,
    );
  }
  const controls = schema.controls;
  if (
    isPlainObject(controls) &&
    controls.default !== undefined &&
    (!isArray(controls.default) ||
      controls.default.length !== fields.length)
  )
    throwBlueprintError(
      FormErrorCode.InvalidControlShape,
      appendSegment(appendSegment(schemaPath, SCHEMA_GROUP.controls), CONTROL_KEY.default),
      {
        group: SCHEMA_GROUP.controls,
        key: CONTROL_KEY.default,
        expected: `array of ${fields.length}`,
      },
      context.options,
    );
  return fields;
};
