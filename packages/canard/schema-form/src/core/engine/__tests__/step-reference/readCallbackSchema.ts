import { isArray } from '@winglet/common-utils/filter';

import {
  DECLARATION_OPTION_KEYS,
  HINT_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import { isRecord } from './isRecord';
import type { Projection } from './project';
import { readStaticAddressKinds } from './readStaticAddressKinds';
import type { CallbackSchema, Field, Kind, Schema } from './types';

/**
 * Read the selected metadata or the structural type hint in a solution.
 * @param field - Occurrence whose authored schema address is visible to callbacks.
 * @param projection - Solution supplying selected metadata and type restrictions.
 * @returns The two schema channels exposed for this field.
 */
export function readCallbackSchema(
  field: Field,
  projection: Projection,
): CallbackSchema {
  const { template } = field;
  const { schemaPath, virtualMembers } = template;
  const facets = projection.selected.get(field.slot.id);
  const selected = facets?.schema;
  const types = projection.bySlot.get(field.slot.id)?.types;
  if (!virtualMembers && selected === undefined)
    return {
      schemaPath,
      jsonSchema: kindHint(types ?? readStaticAddressKinds(template)),
    };
  const { controls, options, nullable, ...schema } = selected ?? {};
  const authoredType = template.schema.type;
  const foldedInteger =
    isArray(schema.type) &&
    schema.type.includes('integer') &&
    schema.type.includes('number') &&
    types?.length === 1 &&
    types[0] === 'number';
  const usesSolvedKinds =
    !virtualMembers &&
    (!facets?.types?.length || foldedInteger) &&
    types?.length;
  const type =
    typeof authoredType === 'string' && types?.[0] === authoredType
      ? authoredType
      : facets?.types
        ? types
        : (schema.type ?? (types?.length === 1 ? types[0] : undefined));
  const hints = isRecord(controls)
    ? Object.fromEntries(
        HINT_CONTROL_KEYS.flatMap((key) =>
          controls[key] === undefined ? [] : [[key, controls[key]]],
        ),
      )
    : {};
  const effectiveOptions = isRecord(options)
    ? Object.fromEntries(
        Object.entries(options).filter(
          ([key]) => !DECLARATION_OPTION_KEYS.some((name) => name === key),
        ),
      )
    : options;
  const jsonSchema: Schema = {
    ...schema,
    ...(Object.keys(hints).length > 0 ? { controls: hints } : {}),
    ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
    ...(usesSolvedKinds
      ? kindHint(types)
      : {
          ...(type === undefined ? {} : { type }),
          ...((facets?.nullable ?? nullable) === undefined
            ? {}
            : { nullable: facets?.nullable ?? nullable }),
        }),
    ...(virtualMembers && { type: 'virtual' }),
  };
  return { schemaPath, jsonSchema };
}

/**
 * Encode solved kinds when ordinary schema composition gives no usable type list.
 * @param types - Nonempty accepted kinds in authored order.
 * @returns A type hint with nullability only when the kinds include null.
 */
function kindHint(types: readonly Kind[]): Schema {
  const nonNull = types.filter((kind) => kind !== 'null');
  return {
    type: nonNull.length > 1 ? nonNull : (nonNull[0] ?? 'null'),
    ...(nonNull.length > 0 && types.includes('null') && { nullable: true }),
  };
}
