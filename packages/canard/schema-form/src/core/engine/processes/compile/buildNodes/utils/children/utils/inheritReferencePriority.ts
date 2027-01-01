import type { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaInput } from '../../../../types/analysis';

/**
 * Align the rank of declarations already grouped by property name or item position.
 * @param referencePriority - Priority of the setting's owner.
 * @returns An optional setting priority for the child input.
 */
export function inheritReferencePriority(
  referencePriority: NonNullable<PropertyDeclaration[typeof REFERENCE_SETTING_PRIORITY]>,
): Pick<SchemaInput, 'referencePriority'> {
  return {
    referencePriority: {
      ...referencePriority,
      rank: [...referencePriority.rank, 0, 0],
      referenceDepths: [...referencePriority.referenceDepths, 0],
    },
  };
}
