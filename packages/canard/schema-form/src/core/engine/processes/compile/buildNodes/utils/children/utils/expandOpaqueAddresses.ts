import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type {
  OpaqueLocation,
  ResolveOpaqueReference,
} from './opaqueSourceAddress';

/** Structural keywords contributing declarations at the same data address. */
const alternatives = [SCHEMA_KEYWORD_ALL_OF, SCHEMA_KEYWORD_ANY_OF, SCHEMA_KEYWORD_ONE_OF] as const;

/**
 * Append same-address declarations in authored traversal order.
 * @param location - One reference holder, field or fragment at this address.
 * @param resolve - Lookup of a reference in its authored resource.
 * @param visited - Local expansion identities, used to stop reference cycles.
 * @param declarations - Destination array for the unique contributing declarations.
 */
export function expandOpaqueAddresses(
  location: OpaqueLocation,
  resolve: ResolveOpaqueReference,
  visited: Set<string>,
  declarations: OpaqueLocation[],
): void {
  const { schema, path, isFragment } = location;
  const key = JSON.stringify([path, isFragment]);
  if (visited.has(key)) return;
  visited.add(key);
  declarations.push(location);
  if (typeof schema.$ref === 'string') {
    const target = resolve(schema.$ref, path);
    if (target && isPlainObject(target.schema))
      expandOpaqueAddresses(
        { schema: target.schema, path: target.schemaPath, isFragment },
        resolve,
        visited,
        declarations,
      );
  }
  for (const keyword of alternatives) {
    const branches = schema[keyword];
    if (isArray(branches))
      for (const [position, branch] of branches.entries())
        if (isPlainObject(branch))
          expandOpaqueAddresses(
            {
              schema: branch,
              path: appendSegment(appendSegment(path, keyword), position),
              isFragment: true,
            },
            resolve,
            visited,
            declarations,
          );
  }
  for (const keyword of [SCHEMA_KEYWORD_THEN, SCHEMA_KEYWORD_ELSE] as const) {
    const branch = schema[keyword];
    if (isPlainObject(branch))
      expandOpaqueAddresses(
        {
          schema: branch,
          path: appendSegment(path, keyword),
          isFragment: true,
        },
        resolve,
        visited,
        declarations,
      );
  }
}
