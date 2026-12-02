import {
  DECLARATION_OPTION_KEYS,
  HINT_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import { branchTypeHint } from './compileSchema/branchTypeHint';
import { isRecord } from './isRecord';
import type { Projection } from './project';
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
  const {
    schema: authored,
    schemaPath,
    isBase,
    virtualMembers,
  } = field.template;
  const facets = projection.selected.get(field.slot.id);
  const types = projection.bySlot.get(field.slot.id)?.types;
  if (!isBase && !virtualMembers && facets?.schema === undefined)
    return {
      schemaPath,
      jsonSchema: types?.length ? staticHint(types) : branchTypeHint(authored),
    };
  const usesStaticKinds =
    !virtualMembers && !facets?.types?.length && types?.length;
  const type =
    typeof authored.type === 'string' && types?.[0] === authored.type
      ? authored.type
      : facets?.types
        ? types
        : (authored.type ?? (types?.length === 1 ? types[0] : undefined));
  const { controls, options, nullable, ...schema } = facets?.schema ?? authored;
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
    ...(usesStaticKinds
      ? staticHint(types)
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
 * Encode solved static kinds in a callback schema with no selected type facets.
 * @param types - Nonempty accepted static kinds in authored order.
 * @returns A type hint with nullability only when the static kinds include null.
 */
function staticHint(types: readonly Kind[]): Schema {
  const nonNull = types.filter((kind) => kind !== 'null');
  return {
    type: nonNull.length > 1 ? nonNull : (nonNull[0] ?? 'null'),
    ...(nonNull.length > 0 && types.includes('null') && { nullable: true }),
  };
}
