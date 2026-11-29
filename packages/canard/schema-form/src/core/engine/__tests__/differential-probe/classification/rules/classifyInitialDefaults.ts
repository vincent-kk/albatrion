import { isRecord } from '../../../step-reference/isRecord';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize conflicting default positions, initialization fills, and default-selected reactions.
 * @param evidence - Authored declarations and operation history.
 * @returns Applicable class for the observation, if any.
 */
export function classifyInitialDefaults(
  evidence: ReturnType<typeof inspectForm>,
): DifferenceClass | undefined {
  const {
    nodes,
    field,
    fragments,
    declarations,
    injects,
    isLoad,
    load,
    onPath,
  } = evidence;
  if (
    isLoad &&
    declarations(field('value')).default !== undefined &&
    fragments.some(
      (fragment) => declarations(fragment).default !== undefined,
    ) &&
    onPath('/value')
  )
    return 'layer-rank';

  if (
    isLoad &&
    field('box').default !== undefined &&
    isRecord(load.box) &&
    onPath('/box/rest')
  )
    return 'container-default-fills-rest';

  if (
    isLoad &&
    injects('source', '/receipt') &&
    field('source').default !== undefined &&
    field('receipt').default !== undefined &&
    (onPath('/source') || onPath('/receipt'))
  )
    return 'rules-after-defaults';

  if (
    isLoad &&
    fragments.some(
      (fragment) =>
        isRecord(fragment.properties) &&
        Object.values(fragment.properties).some(
          (child) => isRecord(child) && child.default !== undefined,
        ),
    ) &&
    nodes.some((node) => node.default !== undefined) &&
    (onPath('/f') || onPath('/g'))
  )
    return 'default-order';
  return undefined;
}
