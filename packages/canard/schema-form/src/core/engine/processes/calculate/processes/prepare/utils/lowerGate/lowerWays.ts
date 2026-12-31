import type { GateInput } from '../../../../structures/contract/types/graphInput';
import { lowerGate } from '../lowerGate';

/** The condition of a joined gate. */
type WaysCondition = Extract<GateInput['condition'], { readonly ways: string }>;

/** Tell the lists of a joined condition from a host further out. They are bound when something asks for them. */
export function lowerWays(
  condition: WaysCondition,
  steps: number,
): WaysCondition {
  const { ways, isAdmission } = condition;
  let lists: WaysCondition['lists'] | undefined;
  return {
    ways: `${ways}^${steps}`,
    ...(isAdmission && { isAdmission }),
    get lists() {
      return (lists ??= condition.lists.map((list) =>
        list.map((each) => lowerGate(each, steps)),
      ));
    },
  };
}
