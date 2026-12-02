import { FormWarningCode } from '@/schema-form/errors';
import type { FormErrorRecord } from '@/schema-form/errors';

import type { Result, State } from '../../../types';
import type { StrategyOperation } from './types';

/**
 * Project warnings the reference specifies and compare the delivered warning occurrences.
 * @param reports - Engine reports flushed at the current delivery boundary.
 * @param previous - Reference state before the member.
 * @param result - Reference state and warnings after the member.
 * @param operation - Input, including the scope of any load or reset.
 * @returns Warning paths and codes in delivery order.
 */
export function readStrategyWarnings(
  reports: readonly FormErrorRecord[],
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
    if (warning === 'detached-write')
      reference.push({ code: FormWarningCode.DetachedNodeWrite });
  }
  const engine = reports
    .filter(
      ({ level, code }) =>
        level === 'warning' && code !== FormWarningCode.NonJsonWholeValue,
    )
    .map(({ code, path }) => ({ code, path }));
  return { engine, reference };
}
