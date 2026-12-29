import {
  type ContainerKind,
  foldVerdict,
  judgePlace,
  type PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { GateInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGates } from './buildGates';

/**
 * Create the reader of what a declaration asks before it lets anything in it give children (`ContributionInput.readGiving`).
 * @param scope - The build's caches.
 * @param declaration - The declaration, with the conditions it has at its place.
 * @returns Undefined for a declaration that is no open alternative and no piece in one.
 */
export function createGivingReader(
  scope: BuildScope,
  { branch, gates }: Pick<PropertyDeclaration, 'branch' | 'gates'>,
): ((kind: ContainerKind) => readonly GateInput[] | undefined) | undefined {
  const opens = branch?.find((way) => way.opens)?.opens;
  const chosen = branch?.find((way) => way.chosen)?.chosen;
  if (!opens && !chosen) return undefined;
  const { gateWays } = scope.blueprint;
  return (kind) => {
    // What a chosen piece asks is part of what the alternative around it asks.
    if (chosen && !judgePlace(gateWays, chosen, kind)) return undefined;
    if (!opens) return [];
    const verdict = judgePlace(gateWays, opens, kind);
    if (!verdict?.asked.length) return verdict?.asked.length === 0 ? [] : undefined;
    // The children ask the same condition, behind the ones of the alternative.
    const asked = foldVerdict(gateWays, gates, verdict);
    return buildGates(scope, [...gates, asked]).slice(gates.length);
  };
}
