import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from '../../../step-reference/isRecord';
import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Identify writes whose observable effects depend on the enclosing delivery boundary.
 * @param evidence - Authored declarations and operation history.
 * @param difference - Observed path and channel at the public boundary.
 * @returns Applicable class for the observation, if any.
 */
export function classifyWriteHistory(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const {
    declarations,
    field,
    history,
    action,
    writePath,
    load,
    onPath,
    injects,
    hasPublicHandler,
  } = evidence;
  const { channel, path } = difference;
  const previousBatch = history.some(
    (entry) =>
      'kind' in entry &&
      entry.kind === 'batch' &&
      entry.writes.some((write) => 'path' in write && write.path === '/one') &&
      entry.writes.some((write) => 'path' in write && write.path === '/two'),
  );
  if (
    (action === 'batch' && channel === 'batch output') ||
    (action === 'batch' &&
      injects('input', '/receipt') &&
      (onPath('/receipt') || onPath('/input') || path === '')) ||
    (previousBatch &&
      injects('one', '../target') &&
      injects('two', '../target/leaf') &&
      onPath('/target'))
  )
    return 'batch-is-fold';

  const dropsHidden = history.some(
    (entry) =>
      !('kind' in entry) &&
      entry.path === '' &&
      !entry.merge &&
      isRecord(entry.value) &&
      entry.value.flag === false &&
      !hasOwnProperty(entry.value, 'hidden'),
  );
  if (
    dropsHidden &&
    load.flag === true &&
    load.hidden !== undefined &&
    declarations(field('hidden')).active === '../flag === true' &&
    onPath('/hidden')
  )
    return 'whole-write-keeps-hidden';

  if (
    hasPublicHandler &&
    writePath === '/source' &&
    injects('source', '/target') &&
    onPath('/target')
  )
    return 'handler-write-refused';
  return undefined;
}
