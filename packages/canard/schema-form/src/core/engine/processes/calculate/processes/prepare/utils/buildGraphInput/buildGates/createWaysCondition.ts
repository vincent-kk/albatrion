import type { GateWays } from '../../../../../../../structures/blueprint';
import type { GateInput } from '../../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../../types/buildScope';
import { lowerGate } from '../../lowerGate';
import { buildLists } from './createWaysCondition/buildLists';

/** The condition of a joined gate. */
type WaysCondition = Extract<GateInput['condition'], { readonly ways: string }>;

/**
 * Create the condition that holds while one of several lists does. The lists are bound when something asks for them, because
 * the scan for recursions asks for none: a schema that meets without end is refused by it, and binding the lists would take
 * several times as long.
 */
export function createWaysCondition(
  scope: BuildScope,
  ways: GateWays,
  earlier: GateInput | undefined,
  climbSteps: number,
): WaysCondition {
  let lists: WaysCondition['lists'] | undefined;
  return Object.freeze({
    ways: String(ways.id),
    ...(ways.after && { isAdmission: true }),
    get lists() {
      return (lists ??= buildLists(
        scope,
        ways,
        earlier && lowerGate(earlier, climbSteps),
      ));
    },
  });
}
