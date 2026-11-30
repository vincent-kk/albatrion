import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { FieldNodeEventType, markFieldNodeEvent } from '../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../record';
import { getRequiredChildren } from '../readings/getRequiredChildren';

/**
 * Publish the required flag of the children of every object host whose schema or children changed at the edge.
 * A field reading does not carry the flag, so it is read from the host's effective `required` list.
 * @param context - Edge facts: changed and entered records
 * @param candidates - Receives every child whose flag changed, so the edge compares it
 */
export function markRequiredChanges<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  candidates: Set<unknown>,
): void {
  const enteredByParent = new Map<Self, Self[]>();
  for (const child of context.enteredNodes) {
    const parent = child.__parent__;
    if (!parent) continue;
    const children = enteredByParent.get(parent);
    if (children) children.push(child);
    else enteredByParent.set(parent, [child]);
  }
  for (const host of context.changedNodes) {
    if (
      host.isDetached ||
      host.blueprintNode.kind !== 'object' ||
      !host.children ||
      (host.__isDeliveryInitialized__ &&
        host.__deliveryPreviousSchema__ === undefined &&
        !(host.__deliveryChanges__ & FieldNodeEventType.UpdateChildren))
    )
      continue;
    const schema = host.__schema__.schema;
    const required = typeof schema === 'object' ? schema.required : undefined;
    const children = getRequiredChildren(
      host,
      enteredByParent.get(host) ?? EMPTY_ARRAY,
    );
    for (const child of children) {
      if (child.__parent__ !== host || child.blueprintNode.kind === 'virtual')
        continue;
      const next = isArray(required) && required.indexOf(child.name) !== -1;
      if (child.isRequired === next) continue;
      child.isRequired = next;
      candidates.add(child);
      if (child.__isDeliveryInitialized__)
        markFieldNodeEvent(child, FieldNodeEventType.UpdateControlledProperties);
    }
  }
}
