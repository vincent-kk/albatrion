import { collectIfGateReadNames } from '@/schema-form/core/engine/settle/utils/collectIfGateReadNames';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/constants/controlKey';

import type { BlueprintGate } from '../../../../blueprint';
import type { GateConditionInput } from '../../../types/engineContract/formInput';
import type { BuildScope } from '../../types/buildScope';
import { describeExpression } from './describeExpression';

/**
 * Describe what decides a gate: a compiled `active` expression, an `active` literal, a validator-backed `if`
 * schema, or a discriminator tag.
 * @param scope - The build's caches
 * @param gate - A blueprint gate
 * @returns The condition
 * @throws Error when an `active` expression is not a literal and has no compiled expression at its address
 */
export function describeGateCondition(
  scope: BuildScope,
  gate: BlueprintGate,
): GateConditionInput {
  if (gate.kind === CONTROL_KEY.discriminator)
    return Object.freeze({
      property: gate.condition.propertyName,
      values: gate.condition.values,
      unreachable: gate.condition.isKindUnreachable === true,
    });
  if (gate.kind === GATE_KIND_IF) {
    const names: string[] = [];
    const hasKnownReads = collectIfGateReadNames(gate.condition, names, false);
    return Object.freeze({ guarded: true as const, ...(hasKnownReads && { names: Object.freeze(names) }) });
  }
  if (typeof gate.condition === 'boolean')
    return Object.freeze({ literal: gate.condition });
  const expression = scope.expressionsByPath.get(gate.schemaPath);
  if (!expression)
    throw new Error(`No compiled expression at ${gate.schemaPath}`);
  return Object.freeze({ expression: describeExpression(scope, expression) });
}
