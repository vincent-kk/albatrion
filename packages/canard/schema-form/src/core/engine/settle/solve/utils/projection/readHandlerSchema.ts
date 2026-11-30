import { isPlainObject } from '@winglet/common-utils/filter';

import {
  DECLARATION_OPTION_KEYS,
  HINT_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelData } from '../../../types/modelData';
import type { HandlerContext } from '../../../types/solvedState';
import type { BoundDeclaration } from '../../types/boundDeclaration';

/** Authored metadata with any callable keywords kept as opaque leaves. */
type SchemaObject = Readonly<Record<string, ModelData>>;

/**
 * Read a callback’s effective schema and preserve authored nested schemas.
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
  let effective: SchemaObject = {};
  let hasContribution = false;
  for (const declaration of selected) {
    const { schema } = declaration;
    if (
      declaration.controlHost !== undefined ||
      !isPlainObject<SchemaObject>(schema) ||
      (declaration.scope === 'fragment' && declaration.context === 'declaration')
    )
      continue;
    hasContribution = true;
    effective = {
      ...effective,
      ...schema,
      ...mergeMetadataGroup(effective, schema, 'controls'),
      ...mergeMetadataGroup(effective, schema, 'options'),
    };
  }
  const type =
    typeof base.type === 'string' && base.type === types[0]
      ? base.type
      : effective.type !== undefined
        ? types
        : (base.type ?? (types.length === 1 ? types[0] : undefined));
  const { controls, options, ...schema } = hasContribution ? effective : base;
  const hints = isPlainObject<SchemaObject>(controls)
    ? Object.fromEntries(
        HINT_CONTROL_KEYS.flatMap((key) =>
          controls[key] === undefined ? [] : [[key, controls[key]]],
        ),
      )
    : {};
  const effectiveOptions = isPlainObject<SchemaObject>(options)
    ? Object.fromEntries(
        Object.entries(options).filter(
          ([key]) => !DECLARATION_OPTION_KEYS.some((name) => name === key),
        ),
      )
    : options;
  return {
    ...schema,
    ...(Object.keys(hints).length > 0 ? { controls: hints } : {}),
    ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
    ...(type === undefined ? {} : { type }),
    ...(template.kind === 'virtual' && { type: 'virtual' }),
  };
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
