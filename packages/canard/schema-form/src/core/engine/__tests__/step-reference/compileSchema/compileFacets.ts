import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { compileExpression } from '../compileExpression';
import { compileOptions } from '../compileOptions';
import { isRecord } from '../isRecord';
import type { Facets, Schema } from '../types';
import { readDeclarationTypes } from './readDeclarationTypes';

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
  const types = readDeclarationTypes(schema);
  if (types) result.types = types;
  if (hasOwnProperty(schema, 'default')) {
    result.defaultValue = schema.default;
    result.defaultOrder = next();
    result.defaultPath = append(
      controlsPath.slice(0, controlsPath.lastIndexOf('/')),
      'default',
    );
  }
  if (hasOwnProperty(schema, 'nullable')) {
    if (typeof schema.nullable !== 'boolean')
      throw new OutsideReferenceError('nullable');
    result.nullable = schema.nullable;
  }
  if (hasOwnProperty(schema, 'options'))
    Object.assign(result, compileOptions(schema.options));
  const controls = schema.controls ?? {};
  if (!isRecord(controls)) throw new OutsideReferenceError('controls');
  for (const key of Object.getOwnPropertyNames(controls)) {
    const value = controls[key];
    switch (key) {
      case 'active':
      case 'fields':
      case 'discriminator':
        break;
      case 'default':
        result.defaultValue = value;
        result.defaultOrder = next();
        result.defaultPath = append(controlsPath, 'default');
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
        result.derived =
          value === undefined
            ? undefined
            : {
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
        result.unsetOnInactive =
          typeof value === 'boolean' || value === undefined
            ? value
            : {
                ...compileExpression(value, key),
                schemaPath: append(controlsPath, key),
              };
        break;
      case 'visible':
      case 'readOnly':
      case 'disabled': {
        if (value === undefined) break;
        const schemaPath = append(controlsPath, key);
        if (typeof value !== 'boolean' && typeof value !== 'string')
          throw new OutsideReferenceError(key);
        result.flags = [
          ...(result.flags ?? []),
          typeof value === 'boolean'
            ? { key, schemaPath, hostClimb: 0, value }
            : {
                key,
                schemaPath,
                hostClimb: 0,
                order: next(),
                expression: { ...compileExpression(value, key), schemaPath },
              },
        ];
        break;
      }
      default:
        throw new OutsideReferenceError(key);
    }
  }
  return result;
}
