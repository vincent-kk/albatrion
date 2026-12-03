import { CHARGE_BUDGET, ORIGIN_VOLUME_BUDGET } from './chargeBudget';
import { comparePosition } from './comparePosition';
import { reactionCharge } from './reactionCharge';
import type { BudgetMember, Field, Lineage } from './types';

/** One authored charge due in a layer, addressed at the affected field. */
interface ChargeRequest {
  /** Lifetime whose causal counts fund the charge. */
  owner: Field;
  /** Authored declaration due to fire or demand a place. */
  declaration: number;
  /** Authored location shared by target-specialized occurrences of the declaration. */
  authoredPath?: string;
  /** Address of the new shape when this is a materialization. */
  materialized?: { path: string; schemaPath: string };
}

/**
 * Admit a layer atomically and report the entire exhausted origin group.
 * @param requests - Actions in the layer, before execution or materialization.
 * @param counts - Charges spent during the current operation, including detached fields.
 * @param inherited - Additional effective writes used for recursive demands.
 * @returns Accepted requests with their lineage or canonically ordered budget members.
 */
export function admitChargeLayer<Request extends ChargeRequest>(
  requests: readonly Request[],
  counts: Map<string, number>,
  inherited?: Lineage,
) {
  const staged = new Map<string, number>();
  const read = (key: string) => staged.get(key) ?? counts.get(key);
  const ordered = [...requests].sort(
    (left, right) =>
      left.declaration - right.declaration ||
      comparePosition(left.owner.position, right.owner.position) ||
      left.owner.path.localeCompare(right.owner.path) ||
      (left.materialized?.path ?? '').localeCompare(
        right.materialized?.path ?? '',
      ),
  );
  const proposed = new Map(
    ordered.map((request) => [
      request,
      reactionCharge(
        request.owner,
        request.declaration,
        read,
        staged,
        inherited,
        request.authoredPath ?? request.materialized?.schemaPath,
      ),
    ]),
  );
  const members: BudgetMember[] = [];
  for (const [request, charge] of proposed) {
    const exhaustedOrigin =
      (staged.get(charge.volumeKey) ?? 0) > ORIGIN_VOLUME_BUDGET;
    if (exhaustedOrigin || charge.count > CHARGE_BUDGET)
      members.push({
        ...charge.member,
        ...request.materialized,
        ...(exhaustedOrigin && {
          origin: charge.origin,
          ...(request.authoredPath !== undefined && {
            schemaPath: request.authoredPath,
          }),
        }),
      });
  }
  if (members.length) return { members };
  for (const [key, value] of staged) counts.set(key, value);
  return { accepted: proposed };
}
