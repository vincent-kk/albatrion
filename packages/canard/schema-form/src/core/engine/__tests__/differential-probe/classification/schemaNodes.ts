import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../step-reference/isRecord';
import type { Schema } from '../../step-reference/types';

/**
 * Follow subschema positions while leaving data and property names opaque.
 * @param node - One authored schema.
 * @returns Schemas reachable in document order, including the supplied root.
 */
export function schemaNodes(node: Schema): Schema[] {
  const children = [
    ...Object.values(isRecord(node.properties) ? node.properties : {}),
    ...Object.values(isRecord(node.$defs) ? node.$defs : {}),
    ...Object.values(isRecord(node.definitions) ? node.definitions : {}),
    ...(isArray(node.allOf) ? node.allOf : []),
    ...(isArray(node.oneOf) ? node.oneOf : []),
    ...(isArray(node.anyOf) ? node.anyOf : []),
    ...(isArray(node.prefixItems) ? node.prefixItems : []),
    ...(isArray(node.items) ? node.items : [node.items]),
    node.if,
    node.then,
    node.else,
    node.additionalItems,
  ];
  return [node, ...children.filter(isRecord).flatMap(schemaNodes)];
}
