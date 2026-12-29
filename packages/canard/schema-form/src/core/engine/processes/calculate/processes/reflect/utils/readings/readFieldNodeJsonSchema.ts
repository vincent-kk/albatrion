import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readKeptSchema } from '../record/shownSchemas';
import { keepSameEntries } from './readFieldNodeJsonSchema/keepSameEntries';
import { showChildren } from './readFieldNodeJsonSchema/showChildren';

/**
 * Read what a field shows: its own settings, with the schema of each child that is there. It is put together here, when somebody
 * reads it, and kept until something in it changes (`markJsonSchemaStale`).
 * @param node - The record; keeps the result.
 * @returns The same object while nothing below differs, and once the settings of the field itself come back. An entry is the `jsonSchema` of the child itself.
 */
export function readFieldNodeJsonSchema<Self extends FieldNodeRecord<Self>>(
  node: Self,
): BlueprintSchema {
  const held = node.__jsonSchema__;
  if (held !== undefined && !node.__isJsonSchemaStale__) return held;
  const own = node.__schema__.schema;
  const shown =
    typeof own === 'object'
      ? showChildren(node, own, readFieldNodeJsonSchema)
      : undefined;
  node.__isJsonSchemaStale__ = false;
  // Without children the settings are all there is, and nothing below can make them stale.
  node.__jsonSchema__ =
    shown && keepSameEntries(readKeptSchema(node) ?? held, shown);
  return node.__jsonSchema__ ?? own;
}
