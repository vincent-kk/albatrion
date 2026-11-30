import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelData } from '../../../types/modelData';
import type { HandlerContext } from '../../../types/solvedState';
import type { BoundDeclaration } from '../../types/boundDeclaration';

/** Authored metadata with any callable keywords kept as opaque leaves. */
type SchemaObject = Readonly<Record<string, ModelData>>;

/**
 * Read effective authored metadata for the callback, including behavioral keys.
 * @param template - Template supplying the base schema and its authored address
 * @param declarations - Contributions bound to this occurrence
 * @param selected - Applicable contributions in authored order
 * @param types - Solved type list after selection
 * @returns Schema arguments for authored callbacks
 */
export function readHandlerSchema(
  template: BlueprintNode,
  declarations: readonly BoundDeclaration[],
  selected: readonly BoundDeclaration[],
  types: readonly SchemaTypeName[],
): HandlerContext['jsonSchema'] {
  const authored = declarations.find(
    (declaration) =>
      declaration.schemaPath === template.schemaPath &&
      declaration.scope === 'node' &&
      declaration.controlHost === undefined,
  )?.schema;
  if (typeof authored === 'boolean') return authored;
  const base = isPlainObject<SchemaObject>(authored) ? authored : {};
  if (template.kind === 'virtual') return { ...base, type: 'virtual' };
  let overlays: SchemaObject = {};
  for (const declaration of selected) {
    const { schema } = declaration;
    if (
      schema === authored ||
      declaration.controlHost !== undefined ||
      !isPlainObject<SchemaObject>(schema) ||
      !hasMetadataContribution(declaration, schema)
    )
      continue;
    overlays = {
      ...overlays,
      ...schema,
      ...mergeMetadataGroup(overlays, schema, 'controls'),
      ...mergeMetadataGroup(overlays, schema, 'options'),
    };
  }
  const type =
    typeof base.type === 'string' && base.type === types[0]
      ? base.type
      : base.type !== undefined || overlays.type !== undefined
        ? types
        : types.length === 1
          ? types[0]
          : undefined;
  return { ...base, ...overlays, ...(type === undefined ? {} : { type }) };
}

/**
 * Distinguish a selected facet from a fragment that only supplies child bindings.
 * @param declaration - Selected contribution and its scope
 * @param schema - Authored keywords of the contribution
 * @returns Whether it contributes to the callback schema
 */
function hasMetadataContribution(
  declaration: BoundDeclaration,
  schema: SchemaObject,
) {
  return (
    declaration.scope === 'node' ||
    hasOwnProperty(schema, 'type') ||
    hasOwnProperty(schema, 'default') ||
    hasOwnProperty(schema, 'nullable') ||
    hasOwnProperty(schema, 'options')
  );
}

/**
 * Combine additive metadata keys across selected overlays.
 * @param prior - Earlier selected overlays
 * @param patch - Newly selected overlay
 * @param name - Metadata group with own-key merge semantics
 * @returns The group override, when a new object group is present
 */
function mergeMetadataGroup(
  prior: SchemaObject,
  patch: SchemaObject,
  name: 'controls' | 'options',
) {
  const group = patch[name];
  if (!isPlainObject<SchemaObject>(group)) return {};
  const previous = prior[name];
  return {
    [name]: {
      ...(isPlainObject<SchemaObject>(previous) ? previous : {}),
      ...group,
    },
  };
}
