import type { Optional } from '@aileron/declare';

import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { KindReader } from '../createKindReader';
import { narrowToBranch } from '../narrowToBranch';
import { orderUnconditional } from '../orderUnconditional';

/**
 * Find the first of declarations that exclude each other that leaves no type to those before it.
 * @param context - Orders the declarations.
 * @param branches - Declarations that apply without a condition and have no type in common.
 * @param evidence - The kind reader of the slot.
 */
export function findExcludingBranch(
  context: AnalysisContext,
  branches: readonly PropertyDeclaration[],
  evidence: KindReader,
): PropertyDeclaration {
  let types: Optional<readonly SchemaTypeName[]>;
  return orderUnconditional(context.fragments, branches).find((each) => {
    types = narrowToBranch(types, each, evidence);
    return types?.length === 0;
  })!;
}
