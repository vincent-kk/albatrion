import type {
  ChargeIdentity,
  ChargeLedger,
  ChargeRequest,
  LineageCounts,
  MutableLineage,
} from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import { chargeLineageLayer } from '../../../utils/budget/chargeLineageLayer';
import { mergeLineageCounts } from '../../../utils/budget/mergeLineageCounts';
import { compareFieldPaths } from '../../../utils/order/compareFieldPaths';
import { comparePosition } from '../../../utils/order/comparePosition';
import type { ProjectedField } from '../../types/projectedField';
import type {
  RecursiveAdmission,
  RecursiveDemand,
  RefusedRecursiveDemand,
} from '../../types/recursiveDemand';
import { inheritLineage } from '../source/inheritLineage';

/**
 * Admit a discovery layer at the enclosing lifetimes that demand its new places.
 * @param input - Installed counts, effective writes and the held source configuration.
 * @param root - Most recent complete projection of the layout.
 * @param discovered - Places already admitted in this Solve.
 * @param ledger - Provisional path and volume charges for this Solve.
 * @returns Whether another layout is needed or which places exceed the budget.
 */
export const growRecursiveLayout = (
  input: SolveInput,
  root: ProjectedField,
  discovered: Map<string, RecursiveAdmission>,
  ledger: ChargeLedger<ChargeIdentity>,
): { changed: boolean; exhausted?: readonly RefusedRecursiveDemand[] } => {
  const lineages = new Map<string, LineageCounts<ChargeIdentity>>();
  const identities = new Map<string, ChargeIdentity>();
  const ranks = new Map<string, readonly number[]>();
  const compareOrigins = (left: ChargeIdentity, right: ChargeIdentity) => {
    if (typeof left === 'number')
      return typeof right === 'number' ? left - right : -1;
    if (typeof right === 'number') return 1;
    return (
      comparePosition(ranks.get(left) ?? [], ranks.get(right) ?? []) ||
      (left < right ? -1 : left === right ? 0 : 1)
    );
  };
  const writes: MutableLineage<ChargeIdentity> = new Map();
  for (const write of input.provenance)
    mergeLineageCounts(writes, write.inheritedCounts, compareOrigins);

  const requests = new Map<
    string,
    ChargeRequest<ChargeIdentity> & { slot: string; demand: RecursiveDemand }
  >();
  const pending = [root];
  for (const field of pending) {
    pending.push(
      ...(field.isClosing ? (field.equationChildren ?? []) : field.children),
    );
    const { source } = field;
    identities.set(source.slot, source.instance ?? source.slot);
    ranks.set(source.slot, field.rank);
    const parent =
      source.parentSlot === undefined
        ? undefined
        : lineages.get(source.parentSlot);
    const counts = inheritLineage(input, source, parent, compareOrigins);
    const admitted = discovered.get(source.slot);
    if (admitted) {
      const { declaration, count, origin } = admitted;
      counts.set(declaration, Math.max(counts.get(declaration) ?? 0, count));
      const origins = (counts.origins ??= new Map());
      const current = origins.get(declaration);
      if (current === undefined || compareOrigins(origin, current) < 0)
        origins.set(declaration, origin);
    } else if (field.recursion && !requests.has(source.slot)) {
      const demand = field.recursion;
      const inheritance: MutableLineage<ChargeIdentity> = new Map();
      mergeLineageCounts(inheritance, counts, compareOrigins);
      mergeLineageCounts(inheritance, parent, compareOrigins);
      mergeLineageCounts(inheritance, writes, compareOrigins);
      requests.set(source.slot, {
        instance: identities.get(demand.ownerSlot) ?? demand.ownerSlot,
        declaration: demand.declaration,
        schemaPath: demand.declaration,
        inherited: inheritance,
        slot: source.slot,
        demand,
      });
    }
    lineages.set(source.slot, counts);
  }
  if (requests.size === 0) return { changed: false };
  const ordered = [...requests.values()].sort((left, right) =>
    compareFieldPaths(left.demand.path, right.demand.path),
  );
  const result = chargeLineageLayer(ledger, ordered, compareOrigins);
  if (result.kind === 'exhausted') {
    const volumes = result.members.some(({ origin }) => origin !== undefined);
    const members = volumes ? result.members : result.members.slice(0, 1);
    return {
      changed: false,
      exhausted: members.map(({ request, origin }) => ({
        ...request.demand,
        ...(origin !== undefined && { origin }),
      })),
    };
  }
  for (const [request, charge] of result.charges)
    discovered.set(request.slot, { ...request.demand, ...charge });
  return { changed: true };
};
