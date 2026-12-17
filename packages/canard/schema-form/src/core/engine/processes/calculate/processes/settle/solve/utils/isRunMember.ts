import { GATE, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';

/**
 * Tells whether a loop run evaluates an occurrence as a member (MODEL 222); containers are produced instead.
 * @param kind - An occurrence kind constant.
 * @returns True for a derived field or a gate.
 */
export function isRunMember(kind: number): boolean {
  return kind === LEAF || kind === GATE;
}
