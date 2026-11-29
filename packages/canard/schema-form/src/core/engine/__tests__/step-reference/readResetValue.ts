import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { isRecord } from './isRecord';
import type { Field, Template, Value } from './types';

/**
 * Restore one object or scalar subtree from the load snapshot.
 * @param target - The existing field occurrence selected by the caller.
 * @param snapshot - Raw input of the latest load.
 * @returns Snapshot value at the target, including missing input.
 */
export function readResetValue(target: Field, snapshot: Value): Value {
  for (let child = target; child.parent; child = child.parent)
    if (
      child.parent.template.items &&
      Number(child.name) >= (child.parent.template.prefixItems?.length ?? 0)
    )
      throw new OutsideReferenceError('reset: array snapshot');
  if (containsArray(target.template))
    throw new OutsideReferenceError('reset: array snapshot');
  let value = snapshot;
  for (const name of target.address) {
    if (
      (!isRecord(value) && !Array.isArray(value)) ||
      !hasOwnProperty(value, name)
    )
      return undefined;
    value = Reflect.get(value, name);
  }
  return value;
}

/**
 * Detect a subtree whose load snapshot would have to follow array edits.
 * @param template - A field or descendant of the reset scope.
 * @returns Whether any array position is subject to resetting.
 */
function containsArray(template: Template): boolean {
  return (
    template.items !== undefined ||
    (template.prefixItems?.some(containsArray) ?? false) ||
    [...template.properties.values()].some(containsArray)
  );
}
