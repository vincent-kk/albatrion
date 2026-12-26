import type { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaInput } from '../../../../types/analysis';

/**
 * Extend the setting rank without letting unrelated sibling indices rank a property.
 * @param referencePriority - Priority of the setting's owner.
 * @param index - Zero for a named property, otherwise the tuple or item rank index.
 * @returns An optional setting priority for the child input.
 */
export function inheritReferencePriority(
  referencePriority: NonNullable<PropertyDeclaration[typeof REFERENCE_SETTING_PRIORITY]>,
  index: number,
): Pick<SchemaInput, 'referencePriority'> {
  return { referencePriority: { ...referencePriority, rank: [...referencePriority.rank, 0, index] } };
}
