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
 * Create the reader of what an open alternative asks before it lets anything in it give children (`ContributionInput.readGiving`). A
 * piece that a condition chooses asks nothing itself: what it bars is part of what the alternative around it asks, and on a way
 * outside of one it bars nothing.
 * @param scope - The build's caches.
 * @param declaration - The declaration, with the conditions it has at its place.
 * @returns Undefined for a declaration that is no open alternative.
 */
export function createGivingReader(
  scope: BuildScope,
  { branch, gates }: Pick<PropertyDeclaration, 'branch' | 'gates'>,
): ((kind: ContainerKind) => readonly GateInput[] | undefined) | undefined {
  const opens = branch?.find((way) => way.opens)?.opens;
  if (!opens) return undefined;
  const { gateWays } = scope.blueprint;
  return (kind) => {
    const verdict = judgePlace(gateWays, opens, kind);
    if (!verdict?.askedGates.length) return verdict?.askedGates.length === 0 ? [] : undefined;
    // The children ask the same condition, behind the ones of the alternative.
    const asked = foldVerdict(gateWays, gates, verdict);
    return buildGates(scope, [...gates, asked]).slice(gates.length);
  };
}
