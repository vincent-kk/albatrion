// Frozen from 5d8267fd8 for the independent Solve oracle.
import type {
  LineageCharge,
  LineageCounts,
} from '../../../../../../types/budget';
import type { SolveInput } from '../../../../../../types/solve';
import type { FieldSource } from '../../../../../../types/sourceState';
import { createLineage } from '../../../../../../utils/budget/createLineage';
import { readWriteBirth } from '../../../../../../utils/budget/readWriteBirth';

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
