import { clone } from '@winglet/common-utils/object';

import type { Projection } from './project';
import { readFormOutput } from './readFormOutput';
import type { Field, FormContext, HandlerContext, Schema } from './types';

/**
 * Supply input channels with direct readings from this solved injection layer.
 * @param field - Live occurrence whose handler is about to be invoked.
 * @param projection - Snapshot shared by all handlers at the layer.
 * @param context - Operation-owned form context.
 * @returns Handler context containing the supported data channels.
 */
export function handlerContext(
  field: Field,
  projection: Projection,
  context: FormContext,
): HandlerContext {
  let root = field;
  while (root.parent) root = root.parent;
  const rootValue = projection.readings.get('')?.output;
  return clone({
    dataPath: field.path,
    schemaPath: field.template.schemaPath,
    jsonSchema: schemaAt(field),
    parentValue: field.parent
      ? readFormOutput(rootValue, field.parent.path)
      : null,
    parentJSONSchema: field.parent ? schemaAt(field.parent) : null,
    rootValue,
    rootJSONSchema: schemaAt(root),
    context,
  });

  /**
   * Compose authored and selected keywords with the field's solved type list.
   * @param node - A field for which this layer has a selection.
   * @returns Its effective schema metadata for the callback.
   */
  function schemaAt(node: Field): Schema {
    const facets = projection.selected.get(node.slot.id);
    const reading = projection.readings.get(node.path);
    const authored = node.template.schema;
    if (node.template.virtualMembers) return { ...authored, type: 'virtual' };
    const types = reading?.types;
    const type =
      typeof authored.type === 'string' && types?.[0] === authored.type
        ? authored.type
        : facets?.types
          ? types
          : (authored.type ?? (types?.length === 1 ? types[0] : undefined));
    return {
      ...authored,
      ...facets?.schema,
      ...(type === undefined ? {} : { type }),
      ...(facets?.nullable === undefined ? {} : { nullable: facets.nullable }),
    };
  }
}
