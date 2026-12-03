import type { DeclarationKey } from '../../types/address';
import type {
  AdmittedCharge,
  CausalOrigin,
  ChargeIdentity,
  ChargeLedger,
  ChargeRequest,
  LineageCharge,
  LineageCounts,
} from '../../types/budget';
import { compareFieldPaths } from '../order/compareFieldPaths';
import { comparePosition } from '../order/comparePosition';
import { createLineage } from './createLineage';
import { ORIGIN_VOLUME_BUDGET } from './originVolumeBudget';
import { SETTLEMENT_BUDGET } from './settlementBudget';

/**
 * Propose all chain counts from one ledger and refuse before installing any charges.
 * @param ledger - Settlement or Solve-local charges through the preceding layer.
 * @param requests - Complete layer of reactions or demanded places.
 * @returns Accepted charges or all offending requests in authored and typed path order.
 */
export function chargeLineageLayer<
  Identity extends ChargeIdentity,
  Request extends ChargeRequest<Identity>,
>(
  ledger: ChargeLedger<Identity>,
  requests: readonly Request[],
):
  | { kind: 'admitted'; charges: ReadonlyMap<Request, AdmittedCharge> }
  | {
      kind: 'exhausted';
      members: readonly { request: Request; origin?: CausalOrigin }[];
    } {
  const nextOwn = new Map<Identity, LineageCounts>();
  const firstCharges = new Map<Identity, Map<DeclarationKey, CausalOrigin>>();
  const volumes = new Map<CausalOrigin, Map<DeclarationKey, number>>();
  const proposals = new Map<Request, LineageCharge>();
  const orders = new Map<DeclarationKey, readonly number[]>();
  const readOwn = (instance: Identity) =>
    ledger.lineage.get(instance) ?? ledger.readLineage?.(instance);
  for (const request of requests) {
    const { instance, declaration, inherited, path, order } = request;
    const earlier = orders.get(declaration);
    if (!earlier || comparePosition(order, earlier) < 0)
      orders.set(declaration, order);

    const previous = readOwn(instance);
    const before = createLineage([previous, inherited]);
    let origin = before.origins?.get(declaration);
    if (!origin) {
      let first = firstCharges.get(instance);
      if (!first) firstCharges.set(instance, (first = new Map()));
      origin = first.get(declaration);
      if (!origin)
        first.set(declaration, (origin = { path, layer: ledger.layer }));
    }
    const charge = {
      declaration,
      count: (before.get(declaration) ?? 0) + 1,
      origin,
    };
    nextOwn.set(
      instance,
      createLineage([nextOwn.get(instance) ?? previous], charge),
    );
    let totals = volumes.get(origin);
    if (!totals) {
      totals = new Map(
        ledger.volumes.get(origin) ?? ledger.readVolume?.(origin),
      );
      volumes.set(origin, totals);
    }
    totals.set(declaration, (totals.get(declaration) ?? 0) + 1);
    proposals.set(request, charge);
  }

  const members: { request: Request; origin?: CausalOrigin }[] = [];
  const charges = new Map<Request, AdmittedCharge>();
  for (const [request, charge] of proposals) {
    const volume = volumes.get(charge.origin)?.get(charge.declaration) ?? 0;
    if (volume > ORIGIN_VOLUME_BUDGET)
      members.push({ request, origin: charge.origin });
    else if (charge.count > SETTLEMENT_BUDGET) members.push({ request });
    charges.set(request, { ...charge, volume });
  }
  if (members.length) {
    members.sort(
      ({ request: left }, { request: right }) =>
        comparePosition(
          orders.get(left.declaration) ?? [],
          orders.get(right.declaration) ?? [],
        ) ||
        (left.declaration < right.declaration
          ? -1
          : left.declaration > right.declaration
            ? 1
            : 0) ||
        compareFieldPaths(
          left.materializedPath ?? left.path,
          right.materializedPath ?? right.path,
        ),
    );
    return { kind: 'exhausted', members };
  }
  for (const [instance, lineage] of nextOwn)
    ledger.lineage.set(instance, lineage);
  for (const [origin, counts] of volumes) ledger.volumes.set(origin, counts);
  if (charges.size) ledger.layer++;
  return { kind: 'admitted', charges };
}
