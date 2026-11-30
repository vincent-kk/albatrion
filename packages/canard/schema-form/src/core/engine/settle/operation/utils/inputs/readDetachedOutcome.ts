import { FormWarningCode } from '@/schema-form/errors';

import type { SettlementInput, SettlementOutcome } from '../../../types/operation';
import type { SettlementState } from '../../../types/settlementState';

/**
 * Refuse a held reference whose lifetime is absent at entry.
 * @param state - Mount whose identities define the caller's held references
 * @param input - One caller operation
 * @returns Refusal with the lifetime's last address, when retired
 */
export function readDetachedOutcome(
  state: SettlementState,
  input: SettlementInput,
): SettlementOutcome | undefined {
  const target =
    input.kind === 'write'
      ? input.write.target
      : 'target' in input
        ? input.target
        : undefined;
  if (!target || !('instance' in target)) return undefined;
  if (state.baseline.fields.has(target.instance)) return undefined;
  return {
    kind: 'refused',
    path: state.retired.get(target.instance) ?? [],
    instance: target.instance,
    code: FormWarningCode.DetachedNodeWrite,
  };
}
