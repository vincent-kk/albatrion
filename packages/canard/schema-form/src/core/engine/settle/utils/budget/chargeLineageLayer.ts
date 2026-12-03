import type { DeclarationKey } from '../../types/address';
import type {
  AdmittedCharge,
  ChargeIdentity,
  ChargeLedger,
  ChargeRequest,
  MutableLineage,
} from '../../types/budget';
import { ORIGIN_VOLUME_BUDGET } from './originVolumeBudget';
import { SETTLEMENT_BUDGET } from './settlementBudget';

/**
 * Compute both charges for every action before installing or invoking a layer.
 * @param ledger - Settlement or Solve-local charges through the preceding layer.
 * @param requests - Complete layer in canonical order.
 * @param compareOrigins - Stable ordering when the current lifetime has several causes.
 * @returns Admitted coordinates for each request, or all members of its exhausted groups.
 */
export function chargeLineageLayer<
  Identity extends ChargeIdentity,
  Request extends ChargeRequest<Identity>,
>(
  ledger: ChargeLedger<Identity>,
  requests: readonly Request[],
  compareOrigins: (left: Identity, right: Identity) => number,
):
  | {
      kind: 'admitted';
      charges: ReadonlyMap<Request, AdmittedCharge<Identity>>;
    }
  | {
      kind: 'exhausted';
      members: readonly { request: Request; origin?: Identity }[];
    } {
  const lineage = new Map<Identity, MutableLineage<Identity>>();
  const volumes = new Map<Identity, Map<DeclarationKey, number>>();
  const charges = new Map<Request, AdmittedCharge<Identity>>();
  for (const request of requests) {
    const { instance, declaration, inherited } = request;
    let own = lineage.get(instance);
    if (!own) {
      const previous = ledger.lineage.get(instance);
      own = new Map(previous);
      if (previous?.origins) own.origins = new Map(previous.origins);
      lineage.set(instance, own);
    }
    const existing = own.origins?.get(declaration);
    const created = inherited?.origins?.get(declaration);
    const origin =
      existing !== undefined &&
      created !== undefined &&
      compareOrigins(created, existing) < 0
        ? created
        : (existing ?? created ?? instance);
    const count =
      Math.max(own.get(declaration) ?? 0, inherited?.get(declaration) ?? 0) + 1;

    let totals = volumes.get(origin);
    if (!totals) {
      totals = new Map(
        ledger.volumes.get(origin) ?? ledger.readVolume?.(origin),
      );
      volumes.set(origin, totals);
    }
    const volume = (totals.get(declaration) ?? 0) + 1;
    totals.set(declaration, volume);
    own.set(declaration, count);
    (own.origins ??= new Map()).set(declaration, origin);
    charges.set(request, { count, origin, volume });
  }

  const exhausted: { request: Request; origin?: Identity }[] = [];
  for (const [request, { count, origin }] of charges) {
    const volume = volumes.get(origin)?.get(request.declaration) ?? 0;
    if (volume > ORIGIN_VOLUME_BUDGET) exhausted.push({ request, origin });
    else if (count > SETTLEMENT_BUDGET) exhausted.push({ request });
  }
  if (exhausted.length) return { kind: 'exhausted', members: exhausted };
  for (const [instance, counts] of lineage)
    ledger.lineage.set(instance, counts);
  for (const [origin, counts] of volumes) ledger.volumes.set(origin, counts);
  return { kind: 'admitted', charges };
}
