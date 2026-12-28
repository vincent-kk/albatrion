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
 * Validate an injection address on the form the wave read. Positions are valid as soon as their declared
 * template exists. The caller validates every entry before installing any write.
 * @param state - The completed solution and its selected layout.
 * @param from - The firing lifetime's typed address in that solution.
 * @param address - The address returned by the handler.
 * @returns The typed address and its declaration, null above the root, or undefined for an operator or undeclared step.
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
