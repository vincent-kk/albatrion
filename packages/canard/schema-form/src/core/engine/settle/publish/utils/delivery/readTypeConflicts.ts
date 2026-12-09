import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { FieldNodeRecord, Publication } from '../../../../record';
import type {
  FieldReading,
  PublishedReadings,
} from '../../../types/solvedState';
import { comparePosition } from '../../../utils/order/comparePosition';

/** A type conflict of one record, with its authored position for ordering among the member's reports. */
export interface TypeConflict {
  /** Authored preorder position of the conflicting field. */
  readonly rank: readonly number[];
  /** Settlement failure that reports the conflict at the field's path. */
  readonly error: SchemaFormError;
}

/**
 * List the empty type intersections the solution flagged on records this member changed or newly put in conflict.
 * @param context - Public records the completed member changed
 * @param readings - Published reading of each live record
 * @param previous - Endpoint the records represented before this member, read for conflicts already reported
 * @returns One `SharedNodeConflict` per such record, in authored preorder
 */
export function readTypeConflicts<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  readings: ReadonlyMap<Self, FieldReading>,
  previous: PublishedReadings,
): TypeConflict[] {
  const conflicts: TypeConflict[] = [];
  for (const [node, reading] of readings) {
    if (!reading.hasTypeConflict || node.isDetached) continue;
    if (
      !context.changedNodes.has(node) &&
      previous.fields.get(reading.instance)?.hasTypeConflict
    )
      continue;
    conflicts.push({
      rank: reading.rank,
      error: new SchemaFormError(
        FormErrorCode.SharedNodeConflict,
        `Active declarations conflict at ${node.path}`,
        {
          path: node.path,
          ...(reading.typeConflictSchemaPath !== undefined && {
            schemaPath: reading.typeConflictSchemaPath,
          }),
        },
      ),
    });
  }
  return conflicts.sort((left, right) =>
    comparePosition(left.rank, right.rank),
  );
}
