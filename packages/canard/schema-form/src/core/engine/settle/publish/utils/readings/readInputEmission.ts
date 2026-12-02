import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { readAcceptedValue } from '../../../../behaviors';
import type { FieldNodeRecord } from '../../../../record';
import type { InstanceId } from '../../../types/address';
import type { FieldReading } from '../../../types/solvedState';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';

/**
 * Read a relay payload using the selected kinds at its live field positions.
 * @param node - Published record at the emission's address.
 * @param emission - Value supplied by the input, which this function never mutates.
 * @param field - Solved reading of the record in the comparison endpoint.
 * @param instances - The endpoint's mapping from records to their solved lifetimes.
 * @param fields - The solved field descriptions at that same endpoint.
 * @returns The input's reading under the current selection, with unread payload data preserved.
 */
export function readInputEmission<Self extends FieldNodeRecord<Self>>(
  node: Self,
  emission: unknown,
  field: FieldReading,
  instances: WeakMap<object, InstanceId>,
  fields: ReadonlyMap<InstanceId, FieldReading>,
): unknown {
  const virtual = node.behavior.type === 'virtual';
  const accepted = virtual
    ? emission
    : readAcceptedValue(emission, field.types);
  const children = node.__childrenByName__;
  if (
    field.strategy !== 'branch' ||
    !children ||
    (!isArray(accepted) && !isPlainValueObject(accepted))
  )
    return accepted;

  const members = virtual ? node.blueprintNode.fields : undefined;
  let reading = accepted;
  for (const key of Object.keys(accepted)) {
    const index = Number(key);
    const name = virtual
      ? String(index) === key
        ? members?.[index]
        : undefined
      : key;
    if (name === undefined || !hasOwnProperty(children, name)) continue;
    const child = children[name];
    if (child.behavior.type === 'virtual') continue;
    const instance = instances.get(child);
    const childField =
      instance === undefined ? undefined : fields.get(instance);
    if (!childField) continue;
    const raw = Reflect.get(accepted, key);
    const value = readInputEmission(child, raw, childField, instances, fields);
    if (Object.is(raw, value)) continue;
    if (reading === accepted)
      reading = isArray(accepted) ? accepted.slice() : { ...accepted };
    Object.defineProperty(reading, key, {
      configurable: true,
      enumerable: true,
      value,
      writable: true,
    });
  }
  return reading;
}
