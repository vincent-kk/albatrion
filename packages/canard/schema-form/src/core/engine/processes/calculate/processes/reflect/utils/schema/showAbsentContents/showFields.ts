import { setDataProperty } from '@winglet/common-utils/object';

import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { EffectiveSchema } from '../../../../../../../structures/blueprint';
import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../structures/contract/types/calculator';
import { joinProperties } from './joinWritten';

/** Settings of one field by keyword. */
type Settings = Readonly<Record<string, unknown>>;

/**
 * Show the fields that every row has. An object that writes none and has none shows none.
 * @param schema - The settings of the object.
 * @param fields - The facts of its fields.
 * @param declared - What the declarations of the object that apply write.
 * @param read - Reads the effective schema of a field.
 */
export function showFields(
  schema: Settings,
  { names, sites, isWritten }: AbsentFields,
  declared: readonly Settings[],
  read: (site: AbsentSite) => EffectiveSchema,
): Settings {
  if (isWritten) {
    const written = joinProperties(declared, names);
    return written ? { [SCHEMA_KEYWORD_PROPERTIES]: written } : {};
  }
  if (!names.length && !(SCHEMA_KEYWORD_PROPERTIES in schema)) return {};
  const properties: Record<string, unknown> = {};
  names.forEach((name, at) =>
    setDataProperty(properties, name, read(sites[at]).schema),
  );
  return { [SCHEMA_KEYWORD_PROPERTIES]: Object.freeze(properties) };
}
