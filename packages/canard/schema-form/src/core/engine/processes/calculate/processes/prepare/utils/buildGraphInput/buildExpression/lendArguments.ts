import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type {
  ExpressionInput,
  ReadInput,
} from '../../../../../structures/contract/types/graphInput';

/**
 * Let an authored expression change the lists and objects it is given, as `sort` does. The ones it reads are also what
 * rules compare with, what other expressions read and what handlers get, so it works on a copy made for the call.
 * @param evaluate - An authored expression that may write (`BlueprintExpression.mayWriteArguments`).
 * @param reads - Its arguments. The form context is the author's own object and is passed as it is.
 * @returns The expression, which copies each list and plain object one level deep.
 */
export function lendArguments(
  evaluate: ExpressionInput['evaluate'],
  reads: readonly ReadInput[],
): ExpressionInput['evaluate'] {
  const lent = reads.flatMap((read, index) => ('context' in read ? [] : [index]));
  return (values) => {
    for (const index of lent) {
      const value = values[index];
      if (typeof value !== 'object' || value === null) continue;
      if (isArray(value)) values[index] = value.slice();
      else if (isPlainObject(value)) values[index] = { ...value };
    }
    return evaluate(values);
  };
}
