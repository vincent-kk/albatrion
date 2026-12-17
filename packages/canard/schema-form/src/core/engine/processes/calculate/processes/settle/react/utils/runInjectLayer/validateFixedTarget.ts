import { JSONPointer as $, resolveWriteSegments } from '@/schema-form/helpers/jsonPointer';

import type { State } from '../../../../../structures/state/types/state';
import type { ReactionPath } from '../../../../../structures/state/types/reactionLineage';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { followInjectionPath } from './followInjectionPath';
import type { InjectionTarget } from './followInjectionPath';

/**
 * Validate an injection address in the completed Solve (MODEL 268). Positions are valid as soon as their declared
 * template exists. The caller validates every entry before installing any write.
 * @param state - The completed solution and its selected layout.
 * @param from - The firing lifetime's typed address in that solution.
 * @param address - The address returned by the handler.
 * @returns The typed address and its declaration, or undefined for an operator or undeclared step.
 */
export function validateFixedTarget(state: State, from: ReactionPath, address: string): InjectionTarget | undefined {
  const names = address === $.Root ? from.map(String) : resolveWriteSegments(formatReactionPath(from), address);
  return names && followInjectionPath(state, names);
}
