import {
  DECLARATION_OPTION_KEYS,
  HINT_CONTROL_KEYS,
} from '@/schema-form/constants/reservedSchemaKeys';

import { branchTypeHint } from './compileSchema/branchTypeHint';
import { isRecord } from './isRecord';
import type { Projection } from './project';
import type { CallbackSchema, Field, Schema } from './types';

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
  if (!isBase && !virtualMembers && facets?.schema === undefined)
    return { schemaPath, jsonSchema: branchTypeHint(authored) };
  const types = projection.bySlot.get(field.slot.id)?.types;
  const type =
    typeof authored.type === 'string' && types?.[0] === authored.type
      ? authored.type
      : facets?.types
        ? types
        : (authored.type ?? (types?.length === 1 ? types[0] : undefined));
  const { controls, options, ...schema } = facets?.schema ?? authored;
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
    ...(type === undefined ? {} : { type }),
    ...(facets?.nullable === undefined ? {} : { nullable: facets.nullable }),
    ...(virtualMembers && { type: 'virtual' }),
  };
  return { schemaPath, jsonSchema };
}
