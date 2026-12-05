import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath, RuleInstance } from '../../../types/address';
import type { CausalOrigin } from '../../../types/budget';
import type { BudgetFailure } from '../../../types/settlementFailure';
import type { PublishedReadings } from '../../../types/solvedState';

/**
 * Name exhausted declarations at the detection endpoint before rollback.
 * @param failure - Typed budget exhaustion from the operation or Solve
 * @param detection - Readings when the budget was exhausted
 * @returns Authored declaration and data address for each reported participant
 */
export function readBudgetParticipants(
  failure: BudgetFailure,
  detection: PublishedReadings,
): readonly {
  readonly path: string | undefined;
  readonly schemaPath: string;
  readonly origin?: string;
}[] {
  if (failure.kind === 'loop')
    return failure.members.map(({ dataPath, schemaPath }) => ({
      path: dataPath,
      schemaPath,
    }));
  const members: readonly (RuleInstance & {
    materializedPath?: FieldPath;
    origin?: CausalOrigin;
  })[] =
    failure.kind === 'arrayExpansion' ? [failure.formula] : failure.members;
  return members.map((member) => {
    const path =
      member.materializedPath ?? detection.fields.get(member.instance)?.path;
    return {
      path: path && joinPointer(path.map(String)),
      schemaPath: member.schemaPath,
      ...(member.origin !== undefined && {
        origin: joinPointer(member.origin.path.map(String)),
      }),
    };
  });
}
