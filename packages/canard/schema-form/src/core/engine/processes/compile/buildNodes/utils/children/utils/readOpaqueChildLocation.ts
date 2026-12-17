import { isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { readStoredChildEdge } from '../../../../utils/features/readStoredChildEdge';
import type { OpaqueLocation } from './opaqueSourceAddress';

/**
 * Read an authored child and retain its original reference location.
 * @param owner - Parent declaration with its original JSON Pointer.
 * @param part - Literal property key or numeric position.
 * @returns Child contributor when the edge holds a schema object.
 */
export function readOpaqueChildLocation(
  owner: OpaqueLocation,
  part: string | number,
): OpaqueLocation | undefined {
  const edge = readStoredChildEdge(owner.schema, part);
  if (!edge || !isPlainObject(edge.schema)) return;
  const location = appendSegment(owner.path, edge.keyword);
  return {
    schema: edge.schema,
    path: edge.key === undefined ? location : appendSegment(location, edge.key),
    isFragment: false,
  };
}
