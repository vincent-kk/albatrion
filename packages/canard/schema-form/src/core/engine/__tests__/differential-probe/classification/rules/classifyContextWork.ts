import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize context witnesses of settlement rules already compared by the probe.
 * @param evidence - Declarations and operation history for the observed form.
 * @param difference - Observed channel and path at the boundary.
 * @returns The settlement rule responsible for the discrepancy, when established.
 */
export function classifyContextWork(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const { action, operation, declarations, field, history, load, writePath } =
    evidence;
  const { channel, path } = difference;
  if (
    channel === 'handler count' &&
    operation &&
    'writes' in operation &&
    operation.writes.some(
      (write) => 'kind' in write && write.kind === 'context',
    ) &&
    operation.writes.filter(
      (write) => !('kind' in write) && write.path === path,
    ).length > 1
  )
    return 'batch-is-fold';
  if (
    action === 'load' &&
    channel === 'handler count' &&
    path === '/source' &&
    load.source === undefined &&
    declarations(field('source')).derived === '@.label' &&
    declarations(field('source')).injectTo !== undefined
  )
    return 'counts';
  if (
    load.value !== undefined &&
    declarations(field('value')).derived === '@.label' &&
    ((action === 'load' && path === '/value') ||
      (action === 'reset' &&
        writePath === '/value' &&
        (path === '/value' || path === '') &&
        history.some((entry) => 'kind' in entry && entry.kind === 'context')))
  )
    return 'load-protects-initial-values';
  return undefined;
}
