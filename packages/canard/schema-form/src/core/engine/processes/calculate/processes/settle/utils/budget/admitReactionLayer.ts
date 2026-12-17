import { compareReactionPaths } from './compareReactionPaths';
import { joinReactionCharge } from './joinReactionCharge';
import type { ReactionAncestry, ReactionCharge, ReactionLedger, ReactionOrigin, ReactionRequest, RefusedReaction } from '../../../../structures/state/types/reactionLineage';

/** The largest admitted chain count under one declaration (MODEL 301). */
const CHAIN_LIMIT = 64;

/** The largest admitted number of charges for one origin and declaration (MODEL 301). */
const VOLUME_LIMIT = 512;

/** The result either records the layer's charges or names every member that exhausted it. */
type LayerAdmission<Request extends ReactionRequest> = { readonly charges: readonly ReactionAncestry[] } | { readonly refused: readonly RefusedReaction<Request>[] };

/**
 * Admit all requests against one ledger boundary (MODEL 295–306).
 * @param ledger - The settlement's owner and volume counts. Updated only on admission.
 * @param requests - The firing rule instances in merge order.
 * @param layer - The firing layer's ordinal in this settlement.
 * @returns The charged ancestry per firing, or ordered members of the refused layer.
 */
export function admitReactionLayer<Request extends ReactionRequest>(ledger: ReactionLedger, requests: readonly Request[], layer: number): LayerAdmission<Request> {
  const totals = new Map<ReactionOrigin, number>();
  const firstCharges = new Map<number, Map<string, ReactionOrigin>>();
  const proposals = requests.map((request) => {
    const prior = joinReactionCharge(ledger.owners.get(request.owner)?.get(request.schemaPath), request.inherited?.get(request.schemaPath));
    const origin = prior?.origin ?? readFirstCharge(firstCharges, request, layer);
    const count = (prior?.count ?? 0) + 1;
    totals.set(origin, (totals.get(origin) ?? ledger.groups.get(origin) ?? 0) + 1);
    return { count, origin };
  });
  const refused: RefusedReaction<Request>[] = [];
  for (let index = 0; index < proposals.length; index++) {
    const { count, origin } = proposals[index];
    if (totals.get(origin)! > VOLUME_LIMIT) refused.push({ request: requests[index], origin });
    else if (count > CHAIN_LIMIT) refused.push({ request: requests[index] });
  }
  if (refused.length) {
    refused.sort((left, right) => left.request.rank - right.request.rank || compareReactionPaths(left.request.path, right.request.path));
    return { refused };
  }
  for (const [origin, count] of totals) ledger.groups.set(origin, count);
  return { charges: proposals.map((charge, index) => recordCharge(ledger, requests[index], charge)) };
}

/** Share the frozen origin of simultaneous first charges by one owner and authored declaration. */
function readFirstCharge(firstCharges: Map<number, Map<string, ReactionOrigin>>, request: ReactionRequest, layer: number): ReactionOrigin {
  let declarations = firstCharges.get(request.owner);
  if (!declarations) firstCharges.set(request.owner, (declarations = new Map()));
  let origin = declarations.get(request.schemaPath);
  if (!origin) declarations.set(request.schemaPath, (origin = { path: request.ownerPath ?? request.path, layer }));
  return origin;
}

/**
 * Record the verified proposal and extend its creator lineage for writes from this firing.
 * @param ledger - The ledger of the settlement.
 * @param request - The admitted occurrence and declaration.
 * @param charge - The proposed coordinates from before the layer.
 * @returns The firing's ancestry, without unrelated charges of this owner.
 */
function recordCharge(ledger: ReactionLedger, request: ReactionRequest, charge: ReactionCharge): ReactionAncestry {
  const { owner, schemaPath, inherited } = request;
  const own = new Map(ledger.owners.get(owner));
  own.set(schemaPath, joinReactionCharge(own.get(schemaPath), charge)!);
  ledger.owners.set(owner, own);
  const ancestry = new Map(inherited);
  ancestry.set(schemaPath, charge);
  return ancestry;
}
