import { joinGates } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type { Slot, SlotEntry } from '../../types/slot';
import { collectFieldActiveGates } from '../gates/collectFieldActiveGates';
import { listOwners } from './sealSlot/listOwners';
import { readWay } from './sealSlot/readWay';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type DeclarationOwners = Map<number, readonly number[]>;

/**
 * Write into the declarations of an address what follows from all ways to them: under which conditions each applies, which
 * declarations of the field lead to it, and whether it can stand at several places.
 * @param context - Construction state; gains the owners of each declaration.
 * @param slot - The declarations of the address, after its last input.
 * @returns The declarations in the order they came.
 */
export function sealSlot(
  context: AnalysisContext,
  { entries, pending }: Slot,
): readonly PropertyDeclaration[] {
  const known = new Map<SlotEntry, readonly BlueprintGate[]>();
  /** Put the conditions of a declaration where what it holds names it. */
  const expand = (gates: readonly BlueprintGate[]): readonly BlueprintGate[] =>
    gates.flatMap((gate) => {
      const holder = pending.get(gate);
      return holder ? readGates(holder) : [gate];
    });
  const readGates = (entry: SlotEntry): readonly BlueprintGate[] => {
    const gates =
      known.get(entry) ??
      joinGates(context.gateWays,
        entry.declaration.schemaPath,
        entry.ways.map((way) => expand(way.gates)),
      );
    known.set(entry, gates);
    return gates;
  };
  const isMovable = ({ ways }: SlotEntry): boolean =>
    ways.length > 1 ||
    ways.some((way) => way.isMovable || (way.from && isMovable(way.from)));
  for (const entry of entries.values()) {
    const { declaration, fragment, ways } = entry;
    const gates = readGates(entry);
    fragment.gates = gates.slice();
    fragment.ways = ways.flatMap((way) => readWay(way, expand));
    declaration.gates = gates.slice();
    const childActiveGates = collectFieldActiveGates(declaration);
    if (childActiveGates) declaration.childActiveGates = childActiveGates;
    if (isMovable(entry)) declaration.isMovable = true;
    if (!context.capabilities.isBranchless) {
      const owners: DeclarationOwners = (context.declarationOwners ??= new Map());
      owners.set(declaration.id, listOwners(entry));
    }
    if (process.env.NODE_ENV !== 'production')
      for (const list of [fragment.order, fragment.gates, declaration.order, declaration.gates])
        Object.freeze(list);
  }
  return [...entries.values()].map(({ declaration }) => declaration);
}
