// Frozen for judge W from src/core/engine/settle/solve/utils/view/readDepartureSettings.ts at 544b08ba1.
import { rebasePointerReadToChild } from '../../../../../../helpers/jsonPointer/utils/rebasePointerReadToChild';

import type { BlueprintExpression } from '@/schema-form/core/engine/blueprint';
import type { DepartureSettings } from '@/schema-form/core/engine/settle/types/solvedState';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';

/**
 * Capture departure controls from the current selected field.
 * @param field - Admitted field with at least one authored declaration
 * @param expressions - Compiled controls from the current blueprint
 * @returns Presence-aware clear and replacement settings
 */
export const readDepartureSettings = (
  field: Extract<ProjectedField, { isLive: true }>,
  expressions: ReadonlyMap<string, BlueprintExpression>,
): DepartureSettings => {
  const unset = readSelectedControl(field.facets, 'unsetOnInactive');
  const replace = readSelectedControl(field.facets, 'inactiveValue');
  const replacement = replace?.value;
  const authored = field.declarations[0];
  if (!authored)
    throw new Error('Missing authored declaration at ' + field.pointer);
  const predicate =
    typeof unset?.value === 'string'
      ? expressions.get(unset.schemaPath)
      : undefined;
  const boundPredicate =
    predicate && unset?.declaration.controlHost !== undefined
      ? {
          dependencies: predicate.dependencies.map(rebasePointerReadToChild),
          evaluate: predicate.evaluate,
          schemaPath: predicate.schemaPath,
        }
      : predicate;
  return {
    hasOwnSetting: unset !== undefined || replace !== undefined,
    declaration: unset?.schemaPath ?? replace?.schemaPath ?? field.schemaPath,
    unsetOnInactive:
      typeof unset?.value === 'boolean' ? unset.value : boundPredicate,
    inactiveValue: replacement,
    inactiveValueDeclaration: replace?.schemaPath,
    reportingDeclaration: { id: authored.id, order: authored.order },
  };
};
