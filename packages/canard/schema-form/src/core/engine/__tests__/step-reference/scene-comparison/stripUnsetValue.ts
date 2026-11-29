import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from '../isRecord';
import type { Schema } from '../types';

/** Keywords whose members are named schemas. */
const SCHEMA_MAPS = [
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'dependentSchemas',
];

/** Keywords whose value is a schema or a list of schemas. */
const SCHEMA_SLOTS = [
  'allOf',
  'anyOf',
  'oneOf',
  'not',
  'if',
  'then',
  'else',
  'items',
  'prefixItems',
  'additionalItems',
  'additionalProperties',
  'contains',
  'propertyNames',
  'unevaluatedProperties',
  'unevaluatedItems',
];

/**
 * Remove only the obsolete control in schema positions, preserving default data and handlers.
 * @param schema - Scene declarations before reference compilation.
 * @returns A copy and whether the keyword was authored anywhere in the schema.
 */
export function stripUnsetValue(schema: Schema): {
  schema: Schema;
  hasUnset: boolean;
} {
  let hasUnset = false;
  const value = Object.fromEntries(
    Object.entries(schema).map(([key, child]) => {
      if (SCHEMA_MAPS.includes(key) && isRecord(child))
        return [
          key,
          Object.fromEntries(
            Object.entries(child).map(([name, nested]) => [
              name,
              visit(nested),
            ]),
          ),
        ];
      if (SCHEMA_SLOTS.includes(key)) return [key, visit(child)];
      if (
        key === 'controls' &&
        isRecord(child) &&
        hasOwnProperty(child, 'unsetValue')
      ) {
        hasUnset = true;
        const { unsetValue: removed, ...controls } = child;
        return [key, controls];
      }
      return [key, child];
    }),
  );
  return { schema: value, hasUnset };

  /**
   * Recurse into a schema position and remember whether it used the removed control.
   * @param node - Schema or schema list.
   * @returns The same position with obsolete controls stripped.
   */
  function visit(node: unknown): unknown {
    if (Array.isArray(node)) return node.map(visit);
    if (!isRecord(node)) return node;
    const stripped = stripUnsetValue(node);
    hasUnset ||= stripped.hasUnset;
    return stripped.schema;
  }
}
