import { isFunction } from '@winglet/common-utils/filter';

import type { BlueprintExpression } from '../../../../blueprint';
import type { InactiveValueResolver } from '../../../../types/controls';
import type { ModelValue } from '../../../types/modelData';
import type { DepartureSettings } from '../../../types/solvedState';
import { isModelValue } from '../../../utils/readings/isModelValue';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';

/**
 * Capture departure controls from the current selected field.
 * @param field - The field whose settings a later commit may use
 * @param expressions - Compiled controls from the current blueprint
 * @returns Presence-aware clear and replacement settings
 */
export const readDepartureSettings = (
  field: ProjectedField,
  expressions: ReadonlyMap<string, BlueprintExpression>,
): DepartureSettings => {
  const unset = readSelectedControl(field.selected, 'unsetOnInactive');
  const replace = readSelectedControl(field.selected, 'inactiveValue');
  const replacement = replace?.value;
  return {
    hasOwnSetting: unset !== undefined || replace !== undefined,
    declaration: unset?.schemaPath ?? replace?.schemaPath ?? field.schemaPath,
    unsetOnInactive:
      typeof unset?.value === 'boolean'
        ? unset.value
        : typeof unset?.value === 'string'
          ? expressions.get(unset.schemaPath)
          : undefined,
    inactiveValue:
      isModelValue(replacement) ||
      isFunction<InactiveValueResolver<ModelValue>>(replacement)
        ? replacement
        : undefined,
    inactiveValueDeclaration: replace?.schemaPath,
    ...(unset?.declaration.controlHost !== undefined && {
      unsetOnInactiveHost: unset.declaration.controlHost,
    }),
  };
};
