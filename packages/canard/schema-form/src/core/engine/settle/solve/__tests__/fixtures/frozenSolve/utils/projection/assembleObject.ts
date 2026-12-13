// Frozen from 5d8267fd8 for the independent Solve oracle.
import { assembleObjectValue } from '../../../../../../../behaviors/index';
import type { BlueprintChildEntry } from '../../../../../../../blueprint/index';
import type { ModelValue } from '../../../../../../types/modelData';
import { isPlainValueObject } from '../../../../../../utils/readings/isPlainValueObject';
import type { ModelObject } from '../../../../../types/modelObject';
import type { ProjectedField } from '../../../../../types/projectedField';

/**
 * Assemble object outputs using the shared key-order calculation.
 * @param entries - Declared properties, including those at a deferred frontier
 * @param children - Child readings in authored order, including dormant properties
 * @param propertyOrder - Selected explicit key priority
 * @param input - The field's current compatible object source
 * @param composesClosure - Use accepted local child readings before output masks
 * @returns An owned object including only published children and opaque keys
 */
export const assembleObject = (
  entries: readonly BlueprintChildEntry[],
  children: readonly ProjectedField[],
  propertyOrder: readonly string[],
  input: ModelObject | undefined,
  composesClosure = false,
): ModelObject => {
  const childValues = new Map<string, ModelValue>();
  for (const entry of entries) childValues.set(entry.name, undefined);
  for (const field of children) {
    const name = field.source.path.at(-1);
    if (
      field.isLive &&
      typeof name === 'string' &&
      (!composesClosure || field.template.kind !== 'virtual')
    )
      childValues.set(
        name,
        composesClosure ? field.closureValue : field.output,
      );
  }
  const result = assembleObjectValue(
    undefined,
    entries,
    propertyOrder,
    undefined,
    childValues,
    input,
    [],
  );
  if (!isPlainValueObject(result))
    throw new Error('Object assembly must return a plain object');
  return result;
};
