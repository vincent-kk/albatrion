import {
  RESERVED_SCHEMA_KEYS,
  STATE_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import type { PresentationFlags } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';
import type { FlagEvaluator } from './createFlagEvaluator';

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
  const { schema } = field;
  const flags: Record<(typeof STATE_CONTROL_KEYS)[number], boolean> = {
    visible: RESERVED_SCHEMA_KEYS.controls.visible.stateInitial,
    readOnly: typeof schema === 'object' && schema.readOnly === true,
    disabled: RESERVED_SCHEMA_KEYS.controls.disabled.stateInitial,
  };
  const structuralCount = field.selected.filter(
    ({ role }) => role === 'declaration',
  ).length;
  for (const declaration of field.selected) {
    if (declaration.context === 'declaration' && structuralCount !== 1)
      continue;
    for (const key of STATE_CONTROL_KEYS) {
      const control = readSelectedControl([declaration], key);
      const value =
        typeof control?.value === 'boolean'
          ? control.value
          : typeof control?.value === 'string'
            ? evaluate(
                control.schemaPath,
                declaration.controlHost ?? field.pointer,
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
