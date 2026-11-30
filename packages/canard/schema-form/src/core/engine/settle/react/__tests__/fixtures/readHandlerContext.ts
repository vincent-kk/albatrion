import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { HandlerContext as ReferenceContext } from '../../../../__tests__/step-reference/types';
import type { ModelData } from '../../../types/modelData';
import type { HandlerContext } from '../../../types/solvedState';
import { toModelValue } from './toModelValue';

/**
 * Validate callable leaves and plain records in a reference handler's metadata.
 * @param context - Reference metadata from one completed solution.
 * @returns The isolated layer context with model types established.
 */
export function readHandlerContext(context: ReferenceContext): HandlerContext {
  if (
    !isModelSchema(context.jsonSchema) ||
    (context.parentJSONSchema !== null &&
      !isModelSchema(context.parentJSONSchema)) ||
    !isModelSchema(context.rootJSONSchema) ||
    !isModelRecord(context.context)
  )
    throw new TypeError('Expected model metadata');
  return {
    ...context,
    jsonSchema: context.jsonSchema,
    parentJSONSchema: context.parentJSONSchema,
    rootJSONSchema: context.rootJSONSchema,
    parentValue: toModelValue(context.parentValue),
    rootValue: toModelValue(context.rootValue),
    context: context.context,
  };
}

/**
 * Validate a boolean schema or an object schema with model leaves.
 * @param schema - One of the reference's schema channels
 * @returns Whether the input is a supported schema argument
 */
function isModelSchema(
  schema: unknown,
): schema is HandlerContext['jsonSchema'] {
  return typeof schema === 'boolean' || isModelRecord(schema);
}

/**
 * Bind a solved metadata record without changing its values.
 * @param record - Reference schema or context metadata.
 * @returns Model data with validated nested callable and value leaves.
 */
function isModelRecord(
  record: unknown,
): record is Readonly<Record<string, ModelData>> {
  return isPlainObject(record) && Object.values(record).every(isModelData);
}

/**
 * Check that an authored leaf belongs to the reference's data domain.
 * @param value - One schema or context member.
 * @returns Whether the member comprises plain values or pure authored functions.
 */
function isModelData(value: unknown): value is ModelData {
  if (isArray(value)) return value.every(isModelData);
  if (isPlainObject(value)) return isModelRecord(value);
  return (
    value === null ||
    value === undefined ||
    ['string', 'number', 'boolean', 'function'].includes(typeof value)
  );
}
