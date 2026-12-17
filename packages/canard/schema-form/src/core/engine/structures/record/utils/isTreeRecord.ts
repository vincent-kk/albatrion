import {
  FIELD_RECORD_RUNTIME,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import type { FieldNodeRecord } from '../types/record';

/**
 * Narrow a key of a shared runtime store to a record of one tree, without an unchecked assertion.
 * @param candidate - Key held by a pending set, an event table or an issue store
 * @param runtime - Runtime that owns the store
 * @returns Whether the key is a record of this tree; a detached or retired record still is
 */
export const isTreeRecord = <Self extends FieldNodeRecord<Self>>(
  candidate: unknown,
  runtime: Self['runtime'],
): candidate is Self =>
  candidate !== null &&
  typeof candidate === 'object' &&
  Reflect.get(candidate, FIELD_RECORD_RUNTIME) === runtime;
