import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath, InstanceId } from '../../../types/address';
import type { FieldReading } from '../../../types/solvedState';
import type { AppliedWrite } from '../../../types/writeStep';

/**
 * Report the first admitted prefix that truncated supplied data in a step.
 * @param writes - Effective writes that supplied the completed Solve
 * @param fields - Preceding readings that locate a reaction's supplying field
 * @param loadRefusal - First refused address of the independently prepared caller load
 * @returns The existing depth diagnostic with the supplying declaration when applicable
 */
export function readRecursiveShapeError(
  writes: readonly AppliedWrite[],
  fields: ReadonlyMap<InstanceId, FieldReading>,
  loadRefusal?: FieldPath,
): SchemaFormError | undefined {
  const refusedWrite = loadRefusal
    ? undefined
    : writes.find(({ recursiveInputRefusal }) => recursiveInputRefusal);
  const refusedPath = loadRefusal ?? refusedWrite?.recursiveInputRefusal;
  if (!refusedPath) return undefined;
  const path = joinPointer(refusedPath.map(String));
  const origin = refusedWrite?.write.origin;
  const rule = origin && origin.kind !== 'caller' ? origin.rule : undefined;
  return new SchemaFormError(
    FormErrorCode.RecursiveShapeDiverged,
    `Recursive shape diverged at ${path}`,
    {
      path,
      ...(rule && {
        sourcePath: fields.get(rule.instance)?.context.dataPath,
        schemaPath: rule.schemaPath,
      }),
    },
  );
}
