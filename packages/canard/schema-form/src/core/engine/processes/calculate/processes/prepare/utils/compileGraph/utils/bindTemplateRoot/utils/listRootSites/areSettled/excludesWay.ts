import type { GateInput } from '../../../../../../../../../structures/contract/types/graphInput';
import { isDeepSame } from '../../../../../../../../../structures/state/utils/values/isDeepSame';
import { CONDITION_PROPERTY_KEY } from '../../../../../../../constants/gateCondition';
import type { RootWay } from '../../../../../../../types/templatePlace';
import { negateName } from '../../nameCondition';

/**
 * Tell whether two ways are never open together: they need one condition both ways round, or one tag at two values. Two lists
 * of tag values that share one do not exclude each other.
 * @param one - A way to the root of a template.
 * @param other - Another way.
 */
export const excludesWay = (one: RootWay, other: RootWay): boolean =>
  one.conditionNames.some((name) =>
    other.conditionNames.includes(negateName(name)),
  ) ||
  one.conditions.some((gate) =>
    other.conditions.some((against) => excludesTag(gate, against)),
  );

/** Tell whether two conditions ask one property for values that have none in common, equal as the evaluation compares them. */
function excludesTag(one: GateInput, other: GateInput): boolean {
  const { condition: left, host } = one;
  const { condition: right, host: around } = other;
  if (!(CONDITION_PROPERTY_KEY in left && CONDITION_PROPERTY_KEY in right))
    return false;
  if (one.negated || other.negated || left.property !== right.property)
    return false;
  if (host.climbSteps !== around.climbSteps || host.group !== around.group)
    return false;
  return !left.values.some((value) =>
    right.values.some((against) => isDeepSame(value, against)),
  );
}
