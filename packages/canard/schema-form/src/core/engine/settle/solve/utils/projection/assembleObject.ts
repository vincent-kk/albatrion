import { isPlainObject } from '@winglet/common-utils/filter';

import { assembleObjectValue } from '../../../../behaviors';
import type { BlueprintNode } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Assemble object outputs using the shared key-order calculation.
 * @param template - Template supplying the authored order and declared names
 * @param children - Admitted child readings
 * @param propertyOrder - Selected explicit key priority
 * @param input - The field's current compatible object source
 * @param extras - Separately stored opaque properties
 * @returns An owned object including only published children and opaque keys
 */
export const assembleObject = (
  template: BlueprintNode,
  children: readonly ProjectedField[],
  propertyOrder: readonly string[],
  input: ModelObject | undefined,
  extras: ModelObject | undefined,
): ModelObject => {
  const childValues = new Map<string, ModelValue>();
  for (const entry of template.childEntries)
    childValues.set(entry.name, undefined);
  for (const field of children) {
    const name = field.source.path.at(-1);
    if (field.isLive && typeof name === 'string')
      childValues.set(name, field.output);
  }
  const result = assembleObjectValue(
    undefined,
    template.childEntries,
    propertyOrder,
    undefined,
    childValues,
    extras ?? input,
    [],
  );
  if (!isPlainObject<ModelObject>(result))
    throw new Error('Object assembly must return a plain object');
  return result;
};
