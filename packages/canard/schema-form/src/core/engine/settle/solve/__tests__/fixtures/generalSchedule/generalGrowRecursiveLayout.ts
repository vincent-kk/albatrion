import type { FieldPath } from '../../../../types/address';
import type {
  ChargeIdentity,
  ChargeLedger,
  ChargeRequest,
  LineageCounts,
} from '../../../../types/budget';
import type { SolveInput } from '../../../../types/solve';
import { chargeLineageLayer } from '../../../../utils/budget/chargeLineageLayer';
import { createLineage } from '../../../../utils/budget/createLineage';
import type { ProjectedField } from '../../../types/projectedField';
import type {
  RecursiveAdmission,
  RecursiveDemand,
  RefusedRecursiveDemand,
} from '../../../types/recursiveDemand';
import { inheritLineage } from '../frozenSolve/utils/source/inheritLineage';

/** Enclosing binding and ancestry available to a new projected place. */
interface BudgetOwner {
  /** Installed lifetime or slot that represents it until this Solve completes. */
  instance: ChargeIdentity;
  /** Address frozen if this owner's charge first establishes the origin. */
  path: FieldPath;
  /** Lineage of the owner before spending any charge in this layer. */
  lineage: LineageCounts;
}

/**
 * Admit discovery against the last complete layer's counts before expanding any place.
 * @param input - Installed lifetimes, write allocations and the current step's ancestry.
 * @param root - Most recent complete projection.
 * @param discovered - Places already admitted in this Solve.
 * @param ledger - Provisional path and volume charges for this Solve.
 * @returns Whether layout grows or the whole layer is refused.
 */
export function generalGrowRecursiveLayout(
  input: SolveInput,
  root: ProjectedField,
  discovered: Map<string, RecursiveAdmission>,
  ledger: ChargeLedger<ChargeIdentity>,
): { changed: boolean; exhausted?: readonly RefusedRecursiveDemand[] } {
  const owners = new Map<string, BudgetOwner>();
  const requests = new Map<
    string,
    ChargeRequest<ChargeIdentity> & {
      slot: string;
      demand: RecursiveDemand;
    }
  >();
  const pending = [root];
  for (const field of pending) {
    pending.push(
      ...(field.isClosing ? (field.equationChildren ?? []) : field.children),
    );
    const { source } = field;
    const parent =
      source.parentSlot === undefined
        ? undefined
        : owners.get(source.parentSlot);
    const admitted = discovered.get(source.slot);
    const lineage = inheritLineage(input, source, parent?.lineage, admitted);
    owners.set(source.slot, {
      instance: source.instance ?? source.slot,
      path: source.path,
      lineage,
    });
    const demand = field.recursion;
    if (admitted || !demand || requests.has(source.slot)) continue;
    const owner = owners.get(demand.ownerSlot);
    if (!owner)
      throw new Error('Recursive demand is missing its enclosing binding');
    requests.set(source.slot, {
      instance: owner.instance,
      path: owner.path,
      order: demand.order,
      declaration: demand.declaration,
      schemaPath: demand.declaration,
      materializedPath: demand.path,
      inherited: createLineage([owner.lineage, input.stepLineage]),
      slot: source.slot,
      demand,
    });
  }
  if (!requests.size) return { changed: false };
  const result = chargeLineageLayer(ledger, [...requests.values()]);
  if (result.kind === 'exhausted')
    return {
      changed: false,
      exhausted: result.members.map(({ request, origin }) => ({
        ...request.demand,
        ...(origin !== undefined && { origin }),
      })),
    };
  for (const [request, charge] of result.charges)
    discovered.set(request.slot, { ...request.demand, ...charge });
  return { changed: true };
}
