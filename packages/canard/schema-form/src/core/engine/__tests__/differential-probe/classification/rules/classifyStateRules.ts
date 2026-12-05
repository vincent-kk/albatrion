import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../../step-reference/isRecord';
import type { Difference } from '../../types';
import type { DifferenceClass } from '../classes';
import type { inspectForm } from '../inspectForm';

/**
 * Recognize gate reads, attachment, interpretation, and recomputation effects.
 * @param evidence - Authored declarations and operation history.
 * @param difference - Observed path and channel at the public boundary.
 * @returns Applicable class for the observation, if any.
 */
export function classifyStateRules(
  evidence: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const {
    nodes,
    field,
    fragments,
    declarations,
    history,
    writePath,
    isLoad,
    load,
    onPath,
    injects,
    trims,
  } = evidence;
  const { channel } = difference;
  if (
    trims &&
    declarations(field('gate')).active === '../list/1 === null' &&
    isLoad &&
    onPath('/gate')
  )
    return 'one-read-rule';

  const readsOwnUnion = fragments.some(({ if: guard, then: branch }) => {
    const reads = isRecord(guard) && guard.properties;
    const narrows = isRecord(branch) && branch.properties;
    return (
      isRecord(reads) &&
      isRecord(reads.p) &&
      typeof reads.p.const === 'string' &&
      isRecord(narrows) &&
      isRecord(narrows.p) &&
      narrows.p.type === 'number'
    );
  });
  if (
    isLoad &&
    isArray(field('p').type) &&
    readsOwnUnion &&
    (onPath('/p') || difference.path === '')
  )
    return 'one-read-rule';

  if (
    onPath('/branch') &&
    writePath === '/mode' &&
    load.mode === 'on' &&
    declarations(field('branch')).active === '@.permit(../mode)' &&
    declarations(field('branch')).inactiveValue !== undefined &&
    history.some(
      (entry) =>
        !('kind' in entry) && entry.path === '/mode' && entry.value === 'throw',
    )
  )
    return 'throw-changes-nothing';

  if (
    writePath === '/value' &&
    declarations(field('copy')).derived === '../value' &&
    fragments.some(
      (fragment) => declarations(fragment).active === './copy === "42"',
    ) &&
    isArray(field('value').type)
  )
    return 'budget';

  const item = field('arr').items;
  if (
    writePath === '/arr' &&
    isRecord(item) &&
    String(declarations(item).injectTo).includes('value + 2') &&
    String(declarations(item).injectTo).includes('/arr') &&
    (onPath('/arr') || difference.path === '')
  )
    return 'budget';

  if (
    channel === 'handler count' &&
    (((onPath('/x') || onPath('/y')) &&
      writePath === '/x' &&
      injects('x', '/y') &&
      injects('y', '/x')) ||
      (onPath('/d2') &&
        (isLoad || writePath === '/a') &&
        declarations(field('d1')).derived === '../a + 1' &&
        declarations(field('d2')).derived === '../d1 - ../a' &&
        injects('d2', '/seen')))
  )
    return 'counts';

  if (
    isArray(field('value').type) &&
    fragments.some(
      (fragment) => declarations(fragment).active === './narrow === true',
    ) &&
    (writePath === '/narrow' || writePath === '') &&
    onPath('/value')
  )
    return 'union-view';

  if (
    writePath === '/y' &&
    declarations(field('o')).derived === '../y === 1 ? ../p1 : ../p2' &&
    nodes.some((node) => declarations(node).derived === '../../x') &&
    onPath('/o/a')
  )
    return 'derived-per-solve';

  const activeAttachment = fragments.some(
    (fragment) =>
      declarations(fragment).active === './flag' &&
      isRecord(fragment.properties) &&
      isRecord(fragment.properties.target) &&
      declarations(fragment.properties.target).derived === '../source',
  );
  if (
    activeAttachment &&
    writePath === '/flag' &&
    load.flag === false &&
    load.target !== undefined &&
    (onPath('/target') || onPath('/source') || onPath('/receipt'))
  )
    return 'attach-fires';

  const liftsMode = history.some(
    (entry) =>
      'kind' in entry &&
      entry.kind === 'batch' &&
      entry.writes.some(
        (write) =>
          !('kind' in write) && write.path === '/mode' && write.value === true,
      ),
  );
  if (
    load.mode === false &&
    liftsMode &&
    fragments.some(
      (fragment) =>
        declarations(fragment).active === './mode === true' &&
        isRecord(fragment.properties) &&
        Object.entries(fragment.properties).some(
          ([name, node]) =>
            (declarations(node).derived !== undefined && onPath('/' + name)) ||
            (String(declarations(node).injectTo).includes('../checkpoint') &&
              (onPath('/' + name) || onPath('/checkpoint'))),
        ),
    )
  )
    return 'attach-fires';
  return undefined;
}
