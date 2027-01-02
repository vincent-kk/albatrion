import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { sameList } from '../../../../../foundations/utils/compute/sameList';
import type {
  BlueprintNode,
  SchemaTypeName,
} from '../../../../../structures/blueprint';

/**
 * Spell the kinds that a field takes as the `type` its schema shows. The type of its node stays as it is, the same object for a list,
 * and what is narrower comes as a list, one kind as well.
 * @param nonNull - The kinds without `null`, in order.
 * @param nodeType - The type of the node that the field has (`BlueprintNode.schemaType`).
 * @returns The type of the node, the given list, or `null` where no kind is left.
 */
export function spellType(
  nonNull: readonly SchemaTypeName[],
  nodeType: BlueprintNode['schemaType'],
): BlueprintNode['schemaType'] {
  if (nonNull.length === 0) return SCHEMA_TYPE_NULL;
  const isOwn = isArray(nodeType)
    ? sameList(nonNull, nodeType)
    : nonNull.length === 1 && nonNull[0] === nodeType;
  return isOwn ? nodeType : nonNull;
}
