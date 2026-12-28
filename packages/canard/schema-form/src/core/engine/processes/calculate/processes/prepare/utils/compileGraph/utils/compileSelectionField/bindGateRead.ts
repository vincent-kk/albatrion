import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { gateIdentity } from './gateIdentity';

/**
 * Reserve a decision read whose owner can differ between instances.
 * @param unit - The reading template.
 * @param field - Its local host.
 * @param gate - The decision the host needs.
 * @param from - Steps already climbed from the contribution to its reading condition.
 * @returns The external placeholder fixed after all template counts are known.
 */
export function bindGateRead(
  unit: CompileUnit,
  field: number,
  gate: GateInput,
  from = 0,
): number {
  const { graph } = unit;
  const index = graph.externals.push(-1) - 1;
  (graph.gateBindings ??= new Map()).set(index, {
    field,
    site: gateIdentity(gate),
    climbSteps: gate.host.climbSteps - from,
  });
  return -index - 2;
}
