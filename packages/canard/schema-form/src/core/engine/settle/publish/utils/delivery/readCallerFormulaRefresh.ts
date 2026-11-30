import type { FieldPath, InstanceId } from '../../../types/address';
import type { SettlementInput } from '../../../types/operation';
import type { PublishedReadings } from '../../../types/solvedState';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { sameModelValue } from '../../../utils/readings/sameModelValue';

/**
 * Name the formula fields whose final value replaced what the caller wrote over them.
 * An uncontrolled input keeps the caller's text until it remounts, so such a field needs
 * a refresh even when both endpoint readings hold the formula's value.
 * @param input - Member entry; only a caller's whole replacement can be replaced below its target
 * @param target - Typed address of the written field, absent when the caller held no live field
 * @param published - Final readings of this member
 * @returns Live formula lifetimes strictly below the target whose value differs from the caller's value at their path
 */
export function readCallerFormulaRefresh(
  input: SettlementInput,
  target: FieldPath | undefined,
  published: PublishedReadings,
): readonly InstanceId[] {
  if (target === undefined || input.kind !== 'write') return [];
  const { mode, value } = input.write;
  if (mode !== 'replace') return [];
  const written = isModelValue(value, true) ? value : undefined;
  const refresh: InstanceId[] = [];
  for (const [instance, field] of published.fields) {
    if (
      field.settings?.derived === undefined ||
      field.value === undefined ||
      field.path.length <= target.length ||
      !isWithinPath(target, field.path)
    )
      continue;
    const callerValue = readPathValue(written, field.path.slice(target.length));
    if (!sameModelValue(callerValue, field.value)) refresh.push(instance);
  }
  return refresh;
}
