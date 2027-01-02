import { isRecord } from '../../../step-reference/isRecord';
import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize the creation and publication of descendants under a null object.
 * @param evidence - Nullable container declarations, input, and write ancestry.
 * @param difference - A host or descendant observation.
 * @returns The deliberate null-ancestor class for an applicable boundary.
 */
export function classifyContainerWrites(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const { field, injects, isLoad, load, onPath, operation, writePath } =
    evidence;
  const box = field('box');
  if (
    box.type !== 'object' ||
    box.nullable !== true ||
    !isRecord(box.properties) ||
    load.box !== null ||
    (!onPath('/box') && difference.path !== '')
  )
    return undefined;

  if (
    isLoad ||
    (writePath === '/send' && injects('send', '/box/leaf')) ||
    (operation &&
      !('kind' in operation) &&
      ((writePath === '/box' && operation.value === null) ||
        (writePath === '' &&
          operation.merge &&
          isRecord(operation.value) &&
          isRecord(operation.value.box))))
  )
    return 'write-creates-null-ancestor';
  return undefined;
}
