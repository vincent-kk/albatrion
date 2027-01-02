import { FormErrorCode } from '@/schema-form/errors';

import { readReferenceFailure } from '../../fixtures/readReferenceFailure';
import type { Result, State } from '../../step-reference/types';
import { normalizeBudgetMembers } from '../comparison/normalizeBudgetMembers';

/**
 * Read surviving reference failures in member order, with budget after declarations.
 * @param members - Individual settlements with their own entry state.
 * @returns Public diagnostics in the order observable at the closing edge.
 */
export function readReferenceDiagnostics(
  members: readonly { result: Result; previous?: State }[],
) {
  return members.flatMap(({ result, previous }) => {
    const declarations: {
      kind: string;
      members: { path: string; schemaPath: string | undefined }[];
      cause?: string;
      sourcePath?: string;
    }[] = (result.failures ?? []).map(readReferenceFailure);
    const prior = previous?.failedReadings ?? previous?.committed;
    const paths = [...result.readings.keys()];
    for (const [path, reading] of result.readings) {
      if (!reading.isLive || !reading.hasTypeConflict) continue;
      const before = prior?.get(path);
      if (before?.hasTypeConflict && before.instance === reading.instance)
        continue;
      const rank = paths.indexOf(path);
      const next = declarations.findIndex(
        ({ sourcePath, members: [member] }) =>
          paths.indexOf(sourcePath ?? member.path) >= rank,
      );
      declarations.splice(next === -1 ? declarations.length : next, 0, {
        kind: FormErrorCode.SharedNodeConflict,
        members: [{ path, schemaPath: reading.typeConflictSchemaPath }],
      });
    }
    return [
      ...declarations,
      ...(result.errors ?? (result.error ? [result.error] : [])).map(
        ({ members }) => ({
          kind: 'budget',
          members: normalizeBudgetMembers(members),
        }),
      ),
    ];
  });
}
