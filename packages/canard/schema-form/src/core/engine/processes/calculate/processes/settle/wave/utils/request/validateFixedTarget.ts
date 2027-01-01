import {
  JSONPointer as $,
  resolveWriteSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { followInjectionPath } from './followInjectionPath';
import type { InjectionTarget } from './followInjectionPath';

/**
 * Validate an injection address on the form the wave read. Names and positions without a field are valid: whether a
 * list has a position is known when the write is installed. The caller validates every entry before installing any write.
 * @param state - The completed solution and its selected layout.
 * @param from - The firing lifetime's typed address in that solution.
 * @param address - The address returned by the handler.
 * @returns The typed address and declaration, null above the root, or undefined for an operator or a step below a
 *   virtual group.
 */
export function validateFixedTarget(
  state: State,
  from: ReactionPath,
  address: string,
): InjectionTarget | null | undefined {
  const names =
    address === $.Root
      ? from.map(String)
      : resolveWriteSegments(formatPath(from), address);
  return names && followInjectionPath(state, names);
}
