import { CHARGE_BUDGET, ORIGIN_VOLUME_BUDGET } from './chargeBudget';
import { compareBudgetPaths } from './compareBudgetPaths';
import type { BudgetPath } from './compareBudgetPaths';
import { fieldBudgetPath } from './fieldBudgetPath';
import { reactionCharge } from './reactionCharge';
import type {
  BudgetLedger,
  BudgetMember,
  ChargeOrigin,
  Field,
  Lineage,
} from './types';

/** One authored charge due in a layer, addressed at the affected field. */
interface ChargeRequest {
  /** Lifetime whose causal counts fund the charge. */
  owner: Field;
  /** Authored declaration due to fire or demand a place. */
  declaration: number;
  /** Authored location shared by target-specialized occurrences of the declaration. */
  authoredPath?: string;
  /** Address of the new shape when this is a materialization. */
  materialized?: { path: string; address: BudgetPath; schemaPath: string };
}

/**
 * Admit all charges from the same pre-layer counts, or leave the ledger intact.
 * @param requests - Actions in the layer, before execution or materialization.
 * @param counts - Charges spent during the current operation, including detached fields.
 * @param inherited - Additional effective writes used for recursive demands.
 * @returns Accepted requests with their lineage or canonically ordered budget members.
 */
export function admitChargeLayer<Request extends ChargeRequest>(
  requests: readonly Request[],
  counts: BudgetLedger,
  inherited?: Lineage,
) {
  const declarations = new Map<string, number>();
  const volumes = new Map<string, number>();
  const orders = new Map<string, number>();
  for (const { authoredPath, declaration, materialized } of requests) {
    const path = authoredPath ?? materialized?.schemaPath;
    if (path !== undefined)
      orders.set(path, Math.min(declaration, orders.get(path) ?? declaration));
  }
  const ordered = requests
    .map((request) => {
      const authored = request.authoredPath ?? request.materialized?.schemaPath;
      return {
        request,
        authored,
        order:
          (authored === undefined ? undefined : orders.get(authored)) ??
          request.declaration,
        address:
          request.materialized?.address ?? fieldBudgetPath(request.owner),
      };
    })
    .sort(
      (left, right) =>
        left.order - right.order ||
        compareBudgetPaths(left.address, right.address),
    );
  const accepted = new Map<Request, ReturnType<typeof reactionCharge>>();
  const owners = new Map<string, { count: number; origin: ChargeOrigin }>();
  for (const { request, authored: path } of ordered) {
    const { owner, declaration } = request;
    const authored = path === undefined ? undefined : 'declaration:' + path;
    const coordinate =
      (authored === undefined
        ? undefined
        : (counts.get(authored) ?? declarations.get(authored))) ?? declaration;
    if (authored !== undefined) declarations.set(authored, coordinate);
    const charge = reactionCharge(
      owner,
      declaration,
      coordinate,
      counts,
      inherited,
    );
    accepted.set(request, charge);
    const previous = owners.get(charge.key);
    owners.set(charge.key, {
      count: Math.max(previous?.count ?? 0, charge.count),
      origin: previous?.origin ?? charge.origin,
    });
    const { volumeKey } = charge;
    volumes.set(
      volumeKey,
      (volumes.get(volumeKey) ?? counts.get(volumeKey) ?? 0) + 1,
    );
  }
  const members: BudgetMember[] = [];
  for (const [request, charge] of accepted) {
    const exhaustedOrigin =
      (volumes.get(charge.volumeKey) ?? 0) > ORIGIN_VOLUME_BUDGET;
    if (!exhaustedOrigin && charge.count <= CHARGE_BUDGET) continue;
    const schemaPath = request.materialized?.schemaPath ?? request.authoredPath;
    members.push({
      ...charge.member,
      path: request.materialized?.path ?? charge.member.path,
      ...(schemaPath !== undefined && { schemaPath }),
      ...(exhaustedOrigin && { origin: charge.origin.path }),
    });
  }
  if (members.length) return { members };
  if (owners.size) {
    const origins = (counts.origins ??= new Map());
    for (const [key, charge] of owners) {
      counts.set(key, charge.count);
      origins.set(key, charge.origin);
    }
    counts.layer = (counts.layer ?? 0) + 1;
  }
  for (const [key, declaration] of declarations) counts.set(key, declaration);
  for (const [key, total] of volumes) counts.set(key, total);
  return { accepted };
}
