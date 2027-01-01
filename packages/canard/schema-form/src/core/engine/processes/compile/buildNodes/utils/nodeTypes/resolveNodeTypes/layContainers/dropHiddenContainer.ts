import { SCHEMA_TYPE_ARRAY, SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import type { ContainerKind } from '../../../../../../../structures/blueprint';
import type { VariantGroup } from '../groupVariantTypes';
import { holdsBothContainers } from '../holdsBothContainers';

/** Leave a node that would be an object and a list the one of them that it can show; the object stands for neither. */
export const dropHiddenContainer = (
  groups: VariantGroup[],
  shown: ContainerKind,
): VariantGroup[] => {
  const hidden = shown === SCHEMA_TYPE_OBJECT ? SCHEMA_TYPE_ARRAY : SCHEMA_TYPE_OBJECT;
  return groups.some(holdsBothContainers)
    ? groups.map((group) => ({
        ...group,
        allowed: group.allowedTypes.filter((type) => type !== hidden),
      }))
    : groups;
};
