import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../structures/blueprint';

/**
 * Tell a literal that adds no condition.
 * @param gate - A blueprint gate
 * @returns Whether the gate is `active: true`, not negated, with no owner conditions
 */
export function isUnconditional(gate: BlueprintGate): boolean {
  return (
    gate.kind === CONTROL_KEY.active &&
    gate.condition === true &&
    gate.isNegated !== true &&
    gate.appliesWhen === undefined
  );
}
