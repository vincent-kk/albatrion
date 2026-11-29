import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import type { Projection } from './project';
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
  const snapshot = {
    dataPath: field.path,
    parentValue: field.parent
      ? projection.readings.get(field.parent.path)?.output
      : null,
    rootValue: projection.readings.get('')?.output,
    context,
  };
  return new Proxy(snapshot, {
    get(target, key, receiver) {
      if (!hasOwnProperty(target, key))
        throw new OutsideReferenceError('injectTo context.' + String(key));
      return structuredClone(Reflect.get(target, key, receiver));
    },
  });
}
