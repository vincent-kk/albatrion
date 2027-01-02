import { FormWarningCode } from '@/schema-form/errors';

import type { Result, State } from '../../../types';
import type { StrategyOperation } from './types';

/**
 * Project a member's warning expectations from its reference readings.
 * @param previous - Reference state before the member.
 * @param result - Reference state and warnings after the member.
 * @param operation - Input, including the scope of any load or reset.
 * @returns Warning paths and codes in delivery order.
 */
export function readReferenceWarnings(
  previous: State | undefined,
  result: Result,
  operation: StrategyOperation,
) {
  const prior = previous?.failedReadings ?? previous?.committed;
  const loadScope =
    'kind' in operation
      ? operation.kind === 'load' || operation.kind === 'form-reset'
        ? ''
        : operation.kind === 'reset'
          ? operation.path
          : undefined
      : undefined;
  const reference: { code: string; path?: string }[] = [];
  for (const [path, reading] of result.readings) {
    const wasLoaded =
      loadScope !== undefined &&
      (path === loadScope || path.startsWith(loadScope + '/'));
    if (
      reading.isLive &&
      reading.isMisfit &&
      (wasLoaded || !prior?.get(path)?.isMisfit)
    )
      reference.push({ code: FormWarningCode.Misfit, path });
  }
  for (const warning of result.warnings ?? []) {
    if (warning !== 'detached-write')
      throw Error('Unclassified reference warning: ' + warning);
    reference.push({ code: FormWarningCode.DetachedNodeWrite });
  }
  return reference;
}
