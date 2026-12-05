import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { SettlementInput } from '../../../types/operation';
import type { SettlementState } from '../../../types/settlementState';

/**
 * Explain a normalized caller's attempted entry without resolving or installing a source.
 * @param state - Successful baseline for a held target
 * @param input - Refused caller operation
 * @returns Canonical address for diagnostic delivery
 */
export function readInputAddress(
  state: SettlementState,
  input: SettlementInput,
): string {
  const target =
    input.kind === 'write'
      ? input.write.target
      : 'target' in input
        ? input.target
        : undefined;
  if (!target) return joinPointer([]);
  if ('path' in target) return joinPointer(target.path.map(String));
  if ('segments' in target) return joinPointer(target.segments);
  const field = state.baseline.fields.get(target.instance);
  return (
    field?.context.dataPath ??
    joinPointer((state.retired.get(target.instance) ?? []).map(String))
  );
}
