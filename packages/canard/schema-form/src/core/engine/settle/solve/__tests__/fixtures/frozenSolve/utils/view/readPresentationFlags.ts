// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  RESERVED_SCHEMA_KEYS,
  STATE_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import type { PresentationFlags } from '../../../../../../types/solvedState';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { FlagEvaluator } from './createFlagEvaluator';
import { readSelectedControl } from '../selection/readSelectedControl';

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
    readOnly: field.facets.some(
      ({ schema }) => typeof schema === 'object' && schema.readOnly === true,
    ),
    disabled: RESERVED_SCHEMA_KEYS.controls.disabled.stateInitial,
  };
  for (const declaration of field.facets) {
    for (const key of STATE_CONTROL_KEYS) {
      const control = readSelectedControl([declaration], key);
      const value =
        typeof control?.value === 'boolean'
          ? control.value
          : typeof control?.value === 'string'
            ? evaluate(
                control.schemaPath,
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
