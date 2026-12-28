import type { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaInput } from '../../../../types/analysis';

/**
 * Extend the setting rank without letting unrelated sibling indices rank a property.
 * @param referencePriority - Priority of the setting's owner.
 * @param index - Authored position of the property, tuple element or item.
 * @param kind - Named properties align across owners, while item positions distinguish children.
 * @returns An optional setting priority for the child input.
 */
export function inheritReferencePriority(
  referencePriority: NonNullable<PropertyDeclaration[typeof REFERENCE_SETTING_PRIORITY]>,
  index: number,
  kind: 'property' | 'item' = 'item',
): Pick<SchemaInput, 'referencePriority'> {
  const position = kind === 'property' ? 0 : index;
  return {
    referencePriority: {
      ...referencePriority,
      rank: [...referencePriority.rank, 0, position],
      referenceDepths: [...referencePriority.referenceDepths, 0],
    },
  };
}
