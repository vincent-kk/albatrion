import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from '../isRecord';
import type { Schema } from '../types';
import { readControlSettings } from './readControlSettings';

/**
 * Read settings owned by the shape declaration itself.
 * @param schema - Authored record of this contribution.
 * @param path - Rebound occurrence receiving its ordinary facets.
 * @param fragment - Whether the controls belong to separate child declarations.
 * @param derivedReads - Compiled dependencies of the field's formula.
 * @returns Ordered facet kinds, targets and reads.
 */
export function readShapeSettings(
  schema: Schema,
  path: string,
  fragment: boolean,
  derivedReads: () => readonly string[],
): string[] {
  const kinds = ['type', 'nullable', 'default'].flatMap((key) =>
    hasOwnProperty(schema, key) ? [key + ' ' + path] : [],
  );
  const settings = isRecord(schema.options) ? schema.options : {};
  for (const key of ['omitEmpty', 'omitTrailingEmpty'])
    if (hasOwnProperty(settings, key)) kinds.push(key + ' ' + path);
  if (!fragment && isRecord(schema.controls))
    kinds.push(...readControlSettings(schema.controls, path, derivedReads));
  return kinds;
}
