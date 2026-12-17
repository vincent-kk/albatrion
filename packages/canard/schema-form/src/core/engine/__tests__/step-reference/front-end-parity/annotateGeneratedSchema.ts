import { hasOwnProperty } from '@winglet/common-utils/lib';

import { compileExpression } from '../compileExpression';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';

/** Every scalar interpretation, with structure supplied separately by an authored edge. */
const untypedLeaf = ['string', 'number', 'boolean', 'object', 'array', 'null'];

/**
 * Give reference grammar fixtures explicit kinds for the engine's analysis.
 * @param schema - Generated schema, with names, controls and keyword order retained.
 * @param isField - Whether this record declares a field, rather than a fragment.
 * @param owner - Base schema already providing a matching place.
 * @returns Analysis-compatible realization of the same authored declaration topology.
 */
export function annotateGeneratedSchema(
  schema: Schema,
  isField = true,
  owner: Schema = {},
): Schema {
  const typed: Record<string, unknown> = {};
  const existing = isRecord(owner.properties) ? owner.properties : {};
  const properties = {
    ...existing,
    ...(isRecord(schema.properties) ? schema.properties : {}),
  };
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'properties' && isRecord(value))
      typed[key] = Object.fromEntries(
        Object.entries(value).map(([name, child]) => [
          name,
          isRecord(child)
            ? annotateGeneratedSchema(
                child,
                isField || !hasOwnProperty(existing, name),
                isRecord(existing[name]) ? existing[name] : undefined,
              )
            : child,
        ]),
      );
    else if ((key === 'items' || key === 'additionalItems') && isRecord(value))
      typed[key] = annotateGeneratedSchema(value, true);
    else if ((key === 'prefixItems' || key === 'items') && Array.isArray(value))
      typed[key] = value.map((child) =>
        isRecord(child) ? annotateGeneratedSchema(child, true) : child,
      );
    else if (
      (key === 'allOf' || key === 'oneOf' || key === 'anyOf') &&
      Array.isArray(value)
    )
      typed[key] = value.map((branch) =>
        isRecord(branch)
          ? annotateGeneratedSchema(branch, false, { properties })
          : branch,
      );
    else if ((key === 'then' || key === 'else') && isRecord(value))
      typed[key] = annotateGeneratedSchema(value, false, { properties });
    else if (
      key === 'controls' &&
      isRecord(value) &&
      typeof value.injectTo === 'string'
    )
      typed[key] = {
        ...value,
        injectTo: compileExpression(value.injectTo, 'injectTo').run([]),
      };
    else typed[key] = value;
  }
  if (isField && typed.type === undefined)
    typed.type =
      typed.properties !== undefined
        ? 'object'
        : typed.items !== undefined || typed.prefixItems !== undefined
          ? 'array'
          : untypedLeaf;
  return typed;
}
