import type { GateWays } from '../../../../../../../../structures/blueprint';
import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../../../types/buildScope';
import { buildGates } from '../../buildGates';

/** Bind the lists of a joined condition once for everything they are asked behind. */
export function buildLists(
  scope: BuildScope,
  ways: GateWays,
  earlier: GateInput | undefined,
): readonly (readonly GateInput[])[] {
  const { after, lists } = ways;
  const before = after ? undefined : earlier;
  const byBefore = scope.wayLists.get(ways) ?? new Map();
  scope.wayLists.set(ways, byBefore);
  const bound =
    byBefore.get(before) ??
    Object.freeze(
      lists.map((list) =>
        after
          ? buildGates(scope, [...after, ...list]).slice(after.length)
          : buildGates(scope, list, undefined, before),
      ),
    );
  byBefore.set(before, bound);
  return bound;
}
