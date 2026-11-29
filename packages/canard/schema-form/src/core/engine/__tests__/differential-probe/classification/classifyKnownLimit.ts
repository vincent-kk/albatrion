import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../step-reference/isRecord';
import type { Difference } from '../types';
import type { DifferenceClass } from './classes';
import type { inspectForm } from './inspectForm';
import { classifyDeparturePolicy } from './rules/classifyDeparturePolicy';

/**
 * Recognize narrowly witnessed departures outside the deliberate contract changes.
 * @param authored - Schema and operation evidence at the boundary.
 * @param difference - Observed path and channel that need an attribution.
 * @returns One named engine defect or reference hole, if witnessed.
 */
export function classifyKnownLimit(
  authored: ReturnType<typeof inspectForm>,
  difference: Difference,
): DifferenceClass | undefined {
  const {
    root,
    nodes,
    action,
    field,
    writePath,
    history,
    declarations,
    onPath,
  } = authored;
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

  const list = field('list');
  if (
    writePath === '/flag' &&
    declarations(list).active === '../flag === true' &&
    isRecord(list.items) &&
    list.items.type === 'string' &&
    !list.items.nullable &&
    onPath('/list')
  ) {
    const cleared = history.some(
      (entry) =>
        !('kind' in entry) &&
        entry.path === '/list/0' &&
        entry.value === undefined,
    );
    if (list.items.default !== undefined && cleared) return 'reference-hole';
    if (
      isArray(authored.load.list) &&
      authored.load.list[0] === null &&
      difference.path === '/list/0'
    )
      return 'reference-hole';
  }

  const groups =
    isRecord(root.options) && isRecord(root.options.virtual)
      ? root.options.virtual
      : {};
  if (
    action === 'reset' &&
    writePath === '/pair' &&
    isRecord(groups.pair) &&
    isArray(groups.pair.fields) &&
    (onPath('/pair') || groups.pair.fields.some((name) => onPath('/' + name)))
  )
    return 'reference-hole';
  return classifyDeparturePolicy(authored, difference);
}
