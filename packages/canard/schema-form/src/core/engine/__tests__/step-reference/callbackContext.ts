import { pointer } from './pointer';
import { readFormOutput } from './readFormOutput';
import type { CallbackSchema, HandlerContext } from './types';

/**
 * Bind the package's callback names to one solved or committed snapshot.
 * @param dataPath - Address of the field in that snapshot.
 * @param field - Selected schema and authored address of this field.
 * @param parentJSONSchema - Selected parent's schema, or null at the root.
 * @param form - Root schema, published output and context from the same snapshot.
 * @returns The eight input channels of a handler or departure resolver.
 */
export function callbackContext(
  dataPath: string,
  field: CallbackSchema,
  parentJSONSchema: HandlerContext['parentJSONSchema'],
  form: Pick<HandlerContext, 'rootJSONSchema' | 'rootValue' | 'context'>,
): HandlerContext {
  return {
    dataPath,
    ...field,
    parentValue:
      dataPath === ''
        ? null
        : readFormOutput(form.rootValue, pointer(dataPath, '..')),
    parentJSONSchema,
    ...form,
  };
}
