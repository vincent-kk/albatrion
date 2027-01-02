import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../../step-reference/isRecord';
import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize supplied-value changes and propagation from initial extents.
 * @param evidence - Authored declarations and operation history.
 * @param difference - Observed path and channel at the public boundary.
 * @returns Applicable class for the observation, if any.
 */
export function classifyLoadProtection(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const {
    field,
    declarations,
    action,
    writePath,
    isLoad,
    load,
    onPath,
    injects,
    trims,
  } = evidence;
  const { channel, path } = difference;
  if (
    (isLoad &&
      onPath('/result') &&
      load.result !== undefined &&
      declarations(field('result')).derived !== undefined) ||
    (action === 'reload-output' &&
      trims &&
      declarations(field('value')).derived !== undefined &&
      (onPath('/value') || path === '')) ||
    (load.box === null &&
      declarations(field('box')).derived !== undefined &&
      onPath('/box') &&
      (isLoad ||
        (channel === 'edge liveness' && difference.operation === 1))) ||
    (isRecord(load.box) &&
      injects('t', '../box') &&
      ((isLoad && onPath('/box/extra')) ||
        (writePath === '/box' && (path === '' || onPath('/box'))))) ||
    (isArray(load.rows) &&
      injects('t', '/rows') &&
      injects('u', '/rows') &&
      (isLoad ||
        (action === 'remove' && writePath === '/rows') ||
        (action === 'batch' && channel === 'edge liveness')) &&
      (onPath('/rows') || path === ''))
  )
    return 'load-protects-initial-values';
  return undefined;
}
