import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';

/** Model-facing settings recorded as part of each authored candidate. */
const controls = [
  'active',
  'derived',
  'injectTo',
  'default',
  'inactiveValue',
  'unsetOnInactive',
];

/**
 * Read declarations and their explicit targets from the front end's schema data.
 * @param schema - Authored record of this contribution.
 * @param path - Rebound occurrence receiving its ordinary facets.
 * @param fragment - Whether direct controls address the authored children.
 * @param reads - Look up the compiled formula dependencies for one group.
 * @returns Ordered facet kind, target and reads records.
 */
export function readShapeSettings(
  schema: Schema,
  path: string,
  fragment: boolean,
  reads: (group: string, source: Schema) => readonly string[],
): string[] {
  const kinds = ['type', 'nullable', 'default'].flatMap((key) =>
    hasOwnProperty(schema, key) ? [key + ' ' + path] : [],
  );
  const settings = isRecord(schema.options) ? schema.options : {};
  for (const key of ['omitEmpty', 'omitTrailingEmpty'])
    if (hasOwnProperty(settings, key)) kinds.push(key + ' ' + path);
  if (!isRecord(schema.controls)) return kinds;
  const targets =
    fragment && isRecord(schema.properties)
      ? Object.keys(schema.properties).map((name) => append(path, name))
      : [path];
  addControls(schema.controls, '/controls', targets);
  const fields = schema.controls.fields;
  if (Array.isArray(fields))
    for (const [index, entry] of fields.entries())
      if (
        isRecord(entry) &&
        Array.isArray(entry.targets) &&
        isRecord(entry.controls)
      )
        addControls(
          entry.controls,
          '/controls/fields/' + index + '/controls',
          entry.targets.flatMap((name) =>
            typeof name === 'string' ? [append(path, name)] : [],
          ),
        );
  return kinds;

  /**
   * Add the declarations one authored group addresses.
   * @param group - Authored controls at this schema position.
   * @param sourcePath - Suffix of the group in the authored declaration.
   * @param addresses - Target occurrences of the allowed controls.
   */
  function addControls(
    group: Schema,
    sourcePath: string,
    addresses: string[],
  ): void {
    for (const key of controls) {
      if (!hasOwnProperty(group, key)) continue;
      if (key === 'active' && sourcePath === '/controls') continue;
      for (const target of addresses)
        kinds.push(
          JSON.stringify([
            key,
            target,
            key === 'active' || key === 'derived'
              ? reads(sourcePath + '/' + key, group)
              : [],
          ]),
        );
    }
  }
}
