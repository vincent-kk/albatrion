import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  RESERVED_SCHEMA_KEYS,
  STATE_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import type { PresentationFlags } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { readFlagKey } from '../flags/readFlagKey';

/**
 * Combine a live field's presentation flags across its selected declarations.
 * @param field - Live field of a completed solution with its selected declarations
 * @param decisions - The solution's decision register, where each flag equation left its result
 * @returns `visible` combined by and, `readOnly` (the effective schema's included) and `disabled` by
 * or; a flag whose register holds no result (it threw, or it is behind an exhausted loop)
 * contributes nothing
 */
export const readPresentationFlags = (
  field: ProjectedField,
  decisions: Pick<ReadonlyMap<string, boolean | undefined>, 'get'>,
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
            ? decisions.get(readFlagKey(
                appendSegment(appendSegment(declaration.schemaPath, 'controls'), key),
                declaration.controlHost ?? field.pointer,
              ))
            : undefined;
      if (value !== undefined)
        flags[key] = RESERVED_SCHEMA_KEYS.controls[key].stateInitial
          ? flags[key] && value
          : flags[key] || value;
    }
  }
  return flags;
};
