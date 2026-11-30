import { CHARGE_BUDGET } from '../chargeBudget';
import { reactionCharge } from '../reactionCharge';
import type { Field, Lineage, MaterializationDemand, Result } from '../types';

/** Admission of one demanded recursive instance under the reaction budget. */
type Materialization =
  | { lineage: Lineage; error?: never }
  | { error: NonNullable<Result['error']>; lineage?: never };

/**
 * Charge recursive shape demand to the instance enclosing the new shape.
 * @param owner - Nearest enclosing occurrence supplying the inherited counts.
 * @param path - Address where the declaration requests the shape.
 * @param demand - Authored identity of the selected condition or formula.
 * @param counts - Reaction counts of this settlement, including detached occurrences.
 * @param lineage - Counts of writes that supplied inputs to this layout.
 * @returns A spent lineage for the new shape, or the exhausted budget.
 */
export function chargeMaterialization(
  owner: Field,
  path: string,
  demand: MaterializationDemand,
  counts: Map<string, number>,
  lineage: Lineage,
): Materialization {
  const charge = reactionCharge(owner, demand.declaration, counts, lineage);
  return charge.count > CHARGE_BUDGET
    ? {
        error: {
          kind: 'materialize',
          members: [{ ...charge.member, path, schemaPath: demand.schemaPath }],
        },
      }
    : { lineage: charge.spend() };
}
