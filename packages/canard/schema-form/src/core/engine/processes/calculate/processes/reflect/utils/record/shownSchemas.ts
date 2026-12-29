import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/** What a field showed last under each of its own settings. */
type ShownBySettings = WeakMap<object, BlueprintSchema>;

/** Only a field whose own settings changed after somebody read it has an entry. */
const shownSchemas = new WeakMap<object, ShownBySettings>();

/**
 * Keep what a field shows before its own settings change, so that it is the same object once they come back.
 * @param node - The record, with the settings that are about to change.
 */
export function keepShownSchema<Self extends FieldNodeRecord<Self>>(
  node: Self,
): void {
  const { schema } = node.__schema__;
  if (node.__jsonSchema__ === undefined || typeof schema !== 'object') return;
  const bySettings: ShownBySettings = shownSchemas.get(node) ?? new WeakMap();
  shownSchemas.set(node, bySettings);
  bySettings.set(schema, node.__jsonSchema__);
}

/**
 * Read what a field showed last under the settings it has now.
 * @param node - The record.
 * @returns Undefined where they did not change since somebody read it.
 */
export function readKeptSchema<Self extends FieldNodeRecord<Self>>(
  node: Self,
): BlueprintSchema | undefined {
  const { schema } = node.__schema__;
  return typeof schema === 'object'
    ? shownSchemas.get(node)?.get(schema)
    : undefined;
}
