import { isRecord } from '../../../step-reference/isRecord';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize reads and deliveries of a single source under conditional type selection.
 * @param evidence - The written selector and the alternatives it controls.
 * @returns Union view if the authored alternatives change kind at that address.
 */
export function classifyConditionalKinds(
  evidence: ReturnType<typeof inspectForm>,
): DifferenceClass | undefined {
  const { declarations, fragments, onPath, writePath } = evidence;
  if (
    !onPath('/value') ||
    (writePath !== '/kind' && writePath !== '/value' && writePath !== '')
  )
    return undefined;
  const kinds = new Set(
    fragments.flatMap((fragment) => {
      const active = declarations(fragment).active;
      const value = isRecord(fragment.properties) && fragment.properties.value;
      return typeof active === 'string' &&
        active.startsWith('./kind === ') &&
        isRecord(value) &&
        typeof value.type === 'string'
        ? [value.type]
        : [];
    }),
  );
  return kinds.size > 1 ? 'union-view' : undefined;
}
