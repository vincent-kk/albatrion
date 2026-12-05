import { cloneLite } from '@winglet/common-utils/object';

import type { HandlerContext } from '../../../types/solvedState';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { isolateSchemaRecord } from './isolateSchemaRecord';

/**
 * Copy one handler's values and schemas from its solved observation.
 * @param context - Context whose plain values are acyclic and callable leaves are pure.
 * @returns Mutable copies of its data, with pure form-context functions shared by identity.
 */
export function isolateHandlerContext(context: HandlerContext): HandlerContext {
  return {
    ...context,
    jsonSchema: isolateSchema(context.jsonSchema),
    parentJSONSchema:
      context.parentJSONSchema === null
        ? null
        : isolateSchema(context.parentJSONSchema),
    rootJSONSchema: isolateSchema(context.rootJSONSchema),
    parentValue: copyCallerInput(context.parentValue),
    rootValue: copyCallerInput(context.rootValue),
    context: cloneLite(context.context),
  };
}

/**
 * Copy one effective schema where objects may contain authored functions.
 * @param schema - Boolean schema or plain authored metadata.
 * @returns Independent metadata with callable leaves delegated.
 */
function isolateSchema(
  schema: HandlerContext['jsonSchema'],
): HandlerContext['jsonSchema'] {
  return typeof schema === 'boolean' ? schema : isolateSchemaRecord(schema);
}
