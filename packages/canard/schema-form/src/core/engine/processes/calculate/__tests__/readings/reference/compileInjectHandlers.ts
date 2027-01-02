import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { compileExpression } from '../../../../../__tests__/step-reference/compileExpression';
import type { Schema } from '../../../../../__tests__/step-reference/types';

/**
 * Turn the handlers a reference case writes as text into the functions the product takes.
 * @param schema - A case's schema.
 * @returns A copy whose `controls.inject` texts are functions; everything else is the same value.
 */
export function compileInjectHandlers(schema: Schema): Schema {
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      key === 'controls' && isPlainObject(value)
        ? compileControls(value)
        : compileWithin(value),
    ]),
  );
}
/** Compile the handlers of every schema in a keyword's value. */
function compileWithin(value: unknown): unknown {
  if (isArray(value)) return value.map(compileWithin);
  return isPlainObject(value) ? compileInjectHandlers(value) : value;
}
/** Compile the handler of a `controls` group and of its `fields` entries. */
function compileControls(controls: Schema): Schema {
  const compiled = compileInjectHandlers(controls);
  return typeof controls.inject === 'string'
    ? {
        ...compiled,
        inject: compileExpression(controls.inject, 'inject').run([]),
      }
    : compiled;
}
