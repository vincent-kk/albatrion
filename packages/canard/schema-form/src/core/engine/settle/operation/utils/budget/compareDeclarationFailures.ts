import {
  joinPointer,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import { compareFieldPaths } from '../../../utils/order/compareFieldPaths';
import { comparePosition } from '../../../utils/order/comparePosition';
import type { FailedEvaluation } from './recordEvaluations';

/**
 * Read schema pointer positions as decimal tokens for clause ordering.
 * @param path - Authored pointer with any synthetic clause suffix
 * @returns Comparable names and positions
 */
function schemaPathTokens(path: string): FieldPath {
  return parsePointerSegments(path).map((token) => {
    if (typeof token !== 'string') return joinPointer([token]).slice(1);
    const position = Number(token);
    return /^-?\d+$/.test(token) && Number.isSafeInteger(position)
      ? position
      : token;
  });
}

/**
 * Order the surviving failures of one operation member.
 * @param left - First failure at its evaluation location
 * @param right - Second failure at its evaluation location
 * @returns Signed order, or zero to keep the first-failure order in a stable sort
 */
export function compareDeclarationFailures(
  left: FailedEvaluation,
  right: FailedEvaluation,
): number {
  const leftTarget = left.target?.path ?? left.reportTarget;
  const rightTarget = right.target?.path ?? right.reportTarget;
  return (
    comparePosition(
      left.reportingDeclaration?.order ?? [],
      right.reportingDeclaration?.order ?? [],
    ) ||
    (left.reportingDeclaration?.id ?? -1) -
      (right.reportingDeclaration?.id ?? -1) ||
    compareFieldPaths(left.occurrence ?? [], right.occurrence ?? []) ||
    Number(leftTarget !== undefined) - Number(rightTarget !== undefined) ||
    compareFieldPaths(leftTarget ?? [], rightTarget ?? []) ||
    compareFieldPaths(
      schemaPathTokens(String(left.error.details.schemaPath ?? left.declaration)),
      schemaPathTokens(String(right.error.details.schemaPath ?? right.declaration)),
    )
  );
}
