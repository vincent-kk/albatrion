import { atOrBelow } from '../../../../__tests__/step-reference/atOrBelow';
import type { inject } from '../../../../__tests__/step-reference/inject';
import type { Call } from '../../../../__tests__/step-reference/types';
import { formCoverage } from './formCoverage';
import type { HandlerCall } from './recordHandlerReturns';

/**
 * Record concrete attachment and write witnesses from the interpreter's layer.
 * @param input - Actual reference layer inputs, including the preceding attachment baseline.
 * @param result - Reference writes in merge order.
 * @param calls - The reference's actual charged calls in this layer.
 * @param captured - Raw handler returns and exceptions captured at invocation.
 */
export function noteInjectFeatures(
  [fields, , { seen }]: Parameters<typeof inject>,
  result: ReturnType<typeof inject>,
  calls: readonly Call[],
  captured: ReadonlyMap<string, HandlerCall>,
): void {
  const { features } = formCoverage;
  for (const { instance, declaration } of calls) {
    const previous = seen.get(instance);
    if (previous?.isLive && !previous.handlers?.includes(declaration))
      features.add('conditional handler attachment');
    if (
      fields.find(({ slot }) => slot.instance === instance)?.template
        .virtualMembers
    )
      features.add('virtual group handlers');
  }
  if (
    result.writes.some(({ path }, index) =>
      result.writes
        .slice(0, index)
        .some(
          (prior) => atOrBelow(path, prior.path) || atOrBelow(prior.path, path),
        ),
    )
  )
    features.add('overlapping entries');
  for (const call of captured.values()) {
    if ('cause' in call) features.add('throwing handlers');
    else if (hasUndefinedEntry(call.returned))
      features.add('undefined entries');
  }
}

/**
 * Identify a handler's authored omitted entry in either supported encoding.
 * @param returned - Raw return before the reference drops absent values.
 * @returns Whether a returned entry has an undefined value.
 */
function hasUndefinedEntry(returned: unknown): boolean {
  if (Array.isArray(returned))
    return returned.some((row) => Array.isArray(row) && row[1] === undefined);
  return (
    returned !== null &&
    typeof returned === 'object' &&
    Object.values(returned).some((value) => value === undefined)
  );
}
