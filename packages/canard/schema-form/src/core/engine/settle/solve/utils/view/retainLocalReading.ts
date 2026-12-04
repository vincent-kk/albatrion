import { EMPTY_OBJECT } from '@winglet/common-utils/constant';

import type { FieldReading, HandlerContext } from '../../../types/solvedState';

/**
 * Keep a scalar reading's local schema and address without anchoring a root version.
 * @param reading - Newly collected scalar without attachments or reaction work
 * @returns Same payload with a context rebound by the requesting checkpoint view
 */
export function retainLocalReading(reading: FieldReading): FieldReading {
  const { dataPath, schemaPath, jsonSchema } = reading.context;
  const local: HandlerContext = {
    dataPath, schemaPath, jsonSchema,
    parentValue: null, parentJSONSchema: null,
    rootValue: undefined, rootJSONSchema: jsonSchema,
    context: EMPTY_OBJECT,
  };
  return Object.assign(reading, { context: local });
}
