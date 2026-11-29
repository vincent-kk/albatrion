import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { compileExpression } from '../compileExpression';
import { compileOptions } from '../compileOptions';
import { isRecord } from '../isRecord';
import type { Facets, Kind, Schema, Value } from '../types';

/**
 * Decode controls and selectable field metadata.
 * @param schema - A field's settings, excluding structure.
 * @param next - Sequence allocator for rule identities.
 * @param controlsPath - Authored pointer fragment of this contribution’s controls.
 * @returns Changing facets in authored order.
 */
export function compileFacets(
  schema: Schema,
  next: () => number,
  controlsPath: string,
): Facets {
  const result: Facets = {};
  if (hasOwnProperty(schema, 'type')) result.types = types(schema.type);
  if (hasOwnProperty(schema, 'default')) {
    result.defaultValue = schema.default;
    result.defaultOrder = next();
  }
  if (hasOwnProperty(schema, 'nullable')) {
    if (typeof schema.nullable !== 'boolean')
      throw new OutsideReferenceError('nullable');
    result.nullable = schema.nullable;
  }
  if (hasOwnProperty(schema, 'options'))
    Object.assign(result, compileOptions(schema.options));
  const controls = requireRecord(schema.controls ?? {}, 'controls');
  for (const [key, value] of Object.entries(controls)) {
    switch (key) {
      case 'active':
      case 'fields':
      case 'discriminator':
        break;
      case 'default':
        result.defaultValue = value;
        result.defaultOrder = next();
        break;
      case 'watch':
        if (typeof value === 'string') break;
        if (
          !Array.isArray(value) ||
          !value.every((path) => typeof path === 'string')
        )
          throw new OutsideReferenceError(key);
        result.watch = value;
        break;
      case 'derived':
        result.derived = {
          order: next(),
          expression: {
            ...compileExpression(value, key),
            schemaPath: append(controlsPath, 'derived'),
          },
        };
        break;
      case 'injectTo': {
        const handlerOrder = next();
        const expression =
          typeof value === 'function'
            ? undefined
            : compileExpression(value, key);
        if (expression && expression.paths.length > 0)
          throw new OutsideReferenceError(key);
        const run = expression ? expression.run([]) : value;
        if (typeof run !== 'function') throw new OutsideReferenceError(key);
        if (run.length > 2) throw new OutsideReferenceError('injectTo context');
        result.handlers = [
          {
            order: handlerOrder,
            schemaPath: append(controlsPath, 'injectTo'),
            run: (input, context) => run(input, context),
          },
        ];
        break;
      }
      case 'inactiveValue':
        result.inactiveValue = value;
        result.inactiveValuePath = append(controlsPath, 'inactiveValue');
        break;
      case 'resetInteraction':
        result.interactionRules = [
          {
            order: next(),
            expression: {
              ...(typeof value === 'boolean'
                ? { paths: [], run: () => value }
                : compileExpression(value, key)),
              schemaPath: append(controlsPath, 'resetInteraction'),
            },
          },
        ];
        break;
      case 'unsetOnInactive':
        if (typeof value !== 'boolean') throw new OutsideReferenceError(key);
        result.unsetOnInactive = value;
        break;
      default:
        throw new OutsideReferenceError(key);
    }
  }
  return result;
}

/**
 * Validate a kind list without normalizing its document order.
 * @param value - Authored type or nonempty type array.
 * @returns Kind list accepted by the reference.
 */
function types(value: Value): Kind[] {
  const kinds: unknown[] = Array.isArray(value) ? value : [value];
  return kinds.map((kind) => {
    switch (kind) {
      case 'string':
      case 'number':
      case 'integer':
      case 'boolean':
      case 'object':
      case 'array':
      case 'null':
        return kind;
      default:
        throw new OutsideReferenceError('type');
    }
  });
}

/**
 * Validate that a schema container is an object.
 * @param value - Input candidate.
 * @param keyword - Vocabulary entry owning that container.
 * @returns Inspectable own keys.
 */
function requireRecord(value: Value, keyword: string): Schema {
  if (!isRecord(value)) throw new OutsideReferenceError(keyword);
  return value;
}
