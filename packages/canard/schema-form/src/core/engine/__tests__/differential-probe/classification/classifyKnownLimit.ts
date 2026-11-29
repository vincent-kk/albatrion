import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../step-reference/isRecord';
import type { Difference } from '../types';
import type { DifferenceClass } from './classes';
import type { inspectForm } from './inspectForm';

/**
 * Recognize narrowly witnessed departures outside the deliberate contract changes.
 * @param authored - Schema and operation evidence at the boundary.
 * @param difference - Observed path and channel that need an attribution.
 * @returns One named engine defect, if witnessed.
 */
export function classifyKnownLimit(
  authored: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const { root, nodes, field, writePath, declarations, onPath } = authored;
  const box = field('box');
  const source = isRecord(box.properties) ? box.properties.source : undefined;
  const handler = declarations(source).injectTo;
  if (
    writePath === '/box/source/n' &&
    typeof handler === 'function' &&
    String(handler).includes('Reflect.set(context.context') &&
    (onPath('/box/source/extra') ||
      onPath('/box/parentLeak') ||
      onPath('/rootLeak') ||
      difference.channel === 'form context')
  )
    return 'handler-mutates-shared-input';

  const tuple = nodes.some((node) => isArray(node.prefixItems));
  if (
    tuple &&
    (authored.isLoad || authored.operation !== undefined) &&
    (onPath('/tup') ||
      (isArray(root.prefixItems) &&
        (difference.path === '' || /^\/\d+$/.test(difference.path))))
  )
    return 'tuple-omits-declared-position';

  if (
    typeof root.$ref === 'string' &&
    isRecord(root.$defs) &&
    nodes.some(
      (node) =>
        node.$ref === root.$ref && declarations(node).active === '../value > 0',
    ) &&
    (authored.isLoad || writePath === '/value') &&
    onPath('/next')
  )
    return 'recursive-reference-admission';

  const groups =
    isRecord(root.options) && isRecord(root.options.virtual)
      ? root.options.virtual
      : {};
  if (
    isRecord(groups.pair) &&
    isArray(groups.pair.fields) &&
    groups.pair.fields.includes('right') &&
    String(declarations(groups.pair).injectTo).includes('/receipt') &&
    (authored.isLoad || writePath === '/right') &&
    (onPath('/receipt') ||
      (onPath('/pair') && difference.channel === 'handler count'))
  )
    return 'virtual-handler-reads-absent';
  return undefined;
}
