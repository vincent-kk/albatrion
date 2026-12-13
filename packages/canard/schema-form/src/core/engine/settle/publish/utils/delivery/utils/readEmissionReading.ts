import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { readAcceptedValue } from '../../../../../behaviors';
import type { FieldNodeRecord } from '../../../../../record';
import type { FormEngine } from '../../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../../../types/recordBinding';
import { isPlainValueObject } from '../../../../utils/readings/isPlainValueObject';

/**
 * Read an input's emission as its field would show it under the current readings (the shown reading): a non-group field accepts the emission by its reading's `kinds`; a branch reads each named entry through
 * the live child record of that name, keeping entries no live child reads. The emission is never mutated.
 * @param node - The record the input emitted at.
 * @param emission - The emitted value.
 * @param engine - The engine at the delivery's boundary.
 * @param binding - The root's records by lifetime.
 * @returns The reading the emission shows.
 */
export function readEmissionReading<Self extends FieldNodeRecord<Self>>(node: Self, emission: unknown, engine: FormEngine, binding: RecordBinding<Self>): unknown {
  const ref = binding.refs.get(node);
  const reading = ref === undefined ? undefined : engine.read(ref);
  if (!reading) return emission;
  const virtual = node.behavior.type === NODE_TYPE_VIRTUAL;
  const accepted = virtual ? emission : readAcceptedValue(emission, reading.kinds);
  const children = node.__childrenByName__;
  if (reading.strategy !== NODE_STRATEGY_BRANCH || !children || (!isArray(accepted) && !isPlainValueObject(accepted))) return accepted;
  const members = virtual ? node.blueprintNode.fields : undefined;
  let shown = accepted;
  for (const key of Object.keys(accepted)) {
    const name = virtual ? (String(Number(key)) === key ? members?.[Number(key)] : undefined) : key;
    if (name === undefined || !hasOwnProperty(children, name) || children[name].behavior.type === NODE_TYPE_VIRTUAL) continue;
    const raw: unknown = Reflect.get(accepted, key);
    const value = readEmissionReading(children[name], raw, engine, binding);
    if (Object.is(raw, value)) continue;
    if (shown === accepted) shown = isArray(accepted) ? accepted.slice() : { ...accepted };
    Object.defineProperty(shown, key, { configurable: true, enumerable: true, value, writable: true });
  }
  return shown;
}
