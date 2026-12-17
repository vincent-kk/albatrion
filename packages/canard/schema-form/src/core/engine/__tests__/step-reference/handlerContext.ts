import { clone } from '@winglet/common-utils/object';

import { callbackContext } from './callbackContext';
import type { Projection } from './project';
import { readCallbackSchema } from './readCallbackSchema';
import type { Field, FormContext, HandlerContext } from './types';

/**
 * Supply input channels with direct readings from this solved injection layer.
 * @param field - Live occurrence whose handler is about to be invoked.
 * @param projection - Snapshot shared by all handlers at the layer.
 * @param context - Operation-owned form context.
 * @returns Handler context containing the supported data channels.
 */
export function handlerContext(
  field: Field,
  projection: Projection,
  context: FormContext,
): HandlerContext {
  let root = field;
  while (root.parent) root = root.parent;
  return clone(
    callbackContext(
      field.path,
      readCallbackSchema(field, projection),
      field.parent
        ? readCallbackSchema(field.parent, projection).jsonSchema
        : null,
      {
        rootValue: projection.readings.get('')?.output,
        rootJSONSchema: readCallbackSchema(root, projection).jsonSchema,
        context,
      },
    ),
  );
}
