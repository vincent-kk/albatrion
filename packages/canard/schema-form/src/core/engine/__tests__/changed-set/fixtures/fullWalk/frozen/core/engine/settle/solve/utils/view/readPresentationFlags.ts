// Frozen for judge W from src/core/engine/settle/solve/utils/view/readPresentationFlags.ts at 544b08ba1.
import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '../../../../../../helpers/jsonPointer/utils/appendSegment';
import { RESERVED_SCHEMA_KEYS, STATE_CONTROL_KEYS } from '../../../../../../constants/reservedSchemaKeys';

import type { PresentationFlags } from '@/schema-form/core/engine/settle/types/solvedState';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import type { FlagEvaluator } from '@/schema-form/core/engine/settle/solve/utils/view/createFlagEvaluator';

/**
 * Combine a live field's presentation flags across its selected declarations.
 * @param field - Live field of a completed solution with its selected declarations
 * @param evaluate - The solution's flag evaluator; a control owned by a parent is anchored at that parent
 * @returns `visible` combined by and, `readOnly` (the effective schema's included) and `disabled` by or
 */
export const readPresentationFlags = (
  field: ProjectedField,
  evaluate: FlagEvaluator['evaluate'],
): PresentationFlags => {
  const flags: Record<(typeof STATE_CONTROL_KEYS)[number], boolean> = {
    visible: RESERVED_SCHEMA_KEYS.controls.visible.stateInitial,
    readOnly: RESERVED_SCHEMA_KEYS.controls.readOnly.stateInitial,
    disabled: RESERVED_SCHEMA_KEYS.controls.disabled.stateInitial,
  };
  for (const declaration of field.facets) {
    const { schema, scope } = declaration;
    if (typeof schema !== 'object') continue;
    if (schema.readOnly === true) flags.readOnly = true;
    if (scope !== 'node' || !isPlainObject(schema.controls)) continue;
    for (const key of STATE_CONTROL_KEYS) {
      if (!hasOwnProperty(schema.controls, key)) continue;
      const control = schema.controls[key];
      const value =
        typeof control === 'boolean'
          ? control
          : typeof control === 'string'
            ? evaluate(
                appendSegment(appendSegment(declaration.schemaPath, 'controls'), key),
                declaration.controlHost ?? field.pointer,
                declaration,
              )
            : undefined;
      if (value !== undefined)
        flags[key] = RESERVED_SCHEMA_KEYS.controls[key].stateInitial
          ? flags[key] && value
          : flags[key] || value;
    }
  }
  return flags;
};
