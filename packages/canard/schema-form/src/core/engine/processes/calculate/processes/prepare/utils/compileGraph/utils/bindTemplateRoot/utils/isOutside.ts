import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';

/** Tell a condition that stands around a template from one its root states itself. */
export const isOutside = ({ host }: GateInput): boolean => host.climbSteps > 0;
