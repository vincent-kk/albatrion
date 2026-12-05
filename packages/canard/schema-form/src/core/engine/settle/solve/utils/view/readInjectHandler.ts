import { isFunction } from '@winglet/common-utils/filter';

import type { BlueprintExpression } from '../../../../blueprint';
import type { InjectAttachment } from '../../../types/solvedState';

/**
 * Bind a handler without calling its authored body during derivation.
 * @param authored - Selected injectTo function or string syntax
 * @param expression - Compiled handler expression, when the author provided a string
 * @returns Synchronous reaction callable, if the declaration supplies one
 */
export const readInjectHandler = (
  authored: unknown,
  expression: BlueprintExpression | undefined,
): InjectAttachment['handler'] | undefined => {
  if (isFunction<InjectAttachment['handler']>(authored)) return authored;
  if (typeof authored !== 'string' || !expression) return undefined;
  return (value, context) => {
    const handler: unknown = expression.evaluate([]);
    return isFunction<InjectAttachment['handler']>(handler)
      ? handler(value, context)
      : undefined;
  };
};
