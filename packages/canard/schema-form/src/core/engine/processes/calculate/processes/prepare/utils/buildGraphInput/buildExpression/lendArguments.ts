import { cloneLite } from '@winglet/common-utils/object';

import type {
  ExpressionInput,
  ReadInput,
} from '../../../../../structures/contract/types/graphInput';

/**
 * Let an authored expression change the lists and objects it is given, as `sort` does. The ones it reads are also what
 * rules compare with, what other expressions read and what handlers get, so it works on a copy made for the call.
 * @param evaluate - An authored expression that may write (`BlueprintExpression.canWriteArguments`).
 * @param reads - Its arguments. The form context is the author's own object and is passed as it is.
 * @returns The expression, which copies every list and plain object it is given and all in them.
 */
export function lendArguments(
  evaluate: ExpressionInput['evaluate'],
  reads: readonly ReadInput[],
): ExpressionInput['evaluate'] {
  const lent = reads.flatMap((read, index) => ('context' in read ? [] : [index]));
  return (values) => {
    for (const index of lent) values[index] = cloneLite(values[index]);
    return evaluate(values);
  };
}
