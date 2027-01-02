import type { ContainerKind } from '../../../../../../../../structures/blueprint';
import type {
  ContributionInput,
  GateInput,
} from '../../../../../../structures/contract/types/graphInput';
import type {
  GateCoordinate,
  SlotWalk,
} from '../../../../../../structures/graph/types/selection';

/**
 * List what the declarations of an address ask before they let anything in them give children of a container.
 * @param readers - The reader of each one, by position (`ContributionInput.readGiving`).
 * @param kind - The container.
 * @param bind - Binds the conditions.
 * @returns Undefined where all of them always let it, so that every way gives children.
 */
export function listAsked(
  readers: readonly ContributionInput['readGiving'][],
  kind: ContainerKind,
  bind: (gates: readonly GateInput[]) => readonly GateCoordinate[],
): SlotWalk['askedGates'] {
  const asked = readers.flatMap((read, position) => {
    const gates = read?.(kind);
    if (!read || gates?.length === 0) return [];
    return [[position, gates && bind(gates)] as const];
  });
  return asked.length > 0 ? new Map(asked) : undefined;
}
