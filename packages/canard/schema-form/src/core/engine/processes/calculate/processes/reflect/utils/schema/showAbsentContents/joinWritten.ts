import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** Settings of one field by keyword. */
type Settings = Readonly<Record<string, unknown>>;

/**
 * Join what several declarations write about one field, so that nothing one of them says is lost and every `$ref` stays.
 * @param written - What they write, by rank.
 * @returns What the only one writes, or one schema with the keys of all. `properties` are joined by name. Where two write
 *   another key differently they stand beside each other in `allOf`. Undefined where nothing is written.
 */
export function joinWritten(written: readonly unknown[]): unknown {
  const distinct = [...new Set(written)].filter((each) => each !== undefined);
  if (distinct.length < 2) return distinct[0];
  const joined: Record<string, unknown> = {};
  for (const settings of distinct) {
    if (!isPlainObject<Settings>(settings) || !canJoin(joined, settings))
      return Object.freeze({ [SCHEMA_KEYWORD_ALL_OF]: Object.freeze(distinct) });
    for (const [key, value] of Object.entries(settings))
      if (key !== SCHEMA_KEYWORD_PROPERTIES) joined[key] = value;
  }
  const properties = joinProperties(distinct);
  if (properties) joined[SCHEMA_KEYWORD_PROPERTIES] = properties;
  return Object.freeze(joined);
}

/**
 * Join the fields that several declarations of an object write.
 * @param declared - The declarations, by rank.
 * @returns Undefined where none writes a field.
 */
export function joinProperties(
  declared: readonly unknown[],
): Settings | undefined {
  const byName = new Map<string, unknown[]>();
  let isWritten = false;
  for (const schema of declared) {
    const properties = isPlainObject<Settings>(schema) && schema.properties;
    if (!isPlainObject<Settings>(properties)) continue;
    isWritten = true;
    for (const [name, field] of Object.entries(properties))
      byName.set(name, [...(byName.get(name) ?? []), field]);
  }
  if (!isWritten) return undefined;
  const joined: Record<string, unknown> = {};
  for (const [name, fields] of byName)
    setDataProperty(joined, name, joinWritten(fields));
  return Object.freeze(joined);
}

/** Tell whether the next settings say nothing else about a key that is there. */
const canJoin = (joined: Settings, next: Settings): boolean =>
  Object.keys(next).every(
    (key) =>
      key === SCHEMA_KEYWORD_PROPERTIES ||
      !(key in joined) ||
      joined[key] === next[key],
  );
