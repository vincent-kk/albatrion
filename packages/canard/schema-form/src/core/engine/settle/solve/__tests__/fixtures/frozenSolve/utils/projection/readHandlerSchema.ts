// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isPlainObject } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../../../../blueprint/index';
import type { ModelData } from '../../../../../../types/modelData';
import type { HandlerContext } from '../../../../../../types/solvedState';

/** Callback metadata contains opaque callable leaves alongside authored data. */
type SchemaObject = Readonly<Record<string, ModelData>>;

/**
 * Expose the addressed field's solved schema to callbacks. The effective-schema merge
 * already keeps hint controls and excludes declaration-only options.
 * @param effective - Selected facets and types for this solved address
 * @returns The same immutable metadata in the callback schema channel
 */
export function readHandlerSchema({
  schema,
}: EffectiveSchema): HandlerContext['jsonSchema'] {
  if (typeof schema === 'boolean') return schema;
  if (isPlainObject<SchemaObject>(schema)) return schema;
  throw Error('Expected effective callback schema metadata');
}
