// Frozen for judge W from src/core/engine/settle/solve/utils/source/inheritLineage.ts at 544b08ba1.
import type { LineageCharge, LineageCounts } from '@/schema-form/core/engine/settle/types/budget';
import type { SolveInput } from '@/schema-form/core/engine/settle/types/solve';
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';
import { createLineage } from '../../../utils/budget/createLineage';
import { readWriteBirth } from '../../../utils/budget/readWriteBirth';

/**
 * Read existing ancestry or construct it at a new lifetime's birth.
 * @param input - Birth ancestry inherited by installed lifetimes and by this step.
 * @param source - Current source binding, provisionally allocated when it has no lifetime.
 * @param parent - Birth ancestry of the immediately enclosing projected lifetime.
 * @param charge - Admitted demand that makes this place recursive.
 * @returns Ancestry of the binding in this Solve.
 */
export function inheritLineage(
  input: SolveInput,
  source: FieldSource,
  parent: LineageCounts | undefined,
  charge?: LineageCharge,
): LineageCounts {
  if (source.instance !== undefined)
    return createLineage([input.lineage.get(source.instance)], charge);
  const write = readWriteBirth(input.writeBirths, source);
  return createLineage(
    write ? [write.lineage] : [parent, input.stepLineage],
    charge,
  );
}
