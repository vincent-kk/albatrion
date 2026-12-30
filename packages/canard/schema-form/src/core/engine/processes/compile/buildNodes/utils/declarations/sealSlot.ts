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
  { entries }: Slot,
): readonly PropertyDeclaration[] {
  const readGates = (entry: SlotEntry): readonly BlueprintGate[] =>
    (entry.gates ??= joinGates(
      context.gateWays,
      entry.declaration.schemaPath,
      // The first condition of a way from a declaration stands for all conditions of that one.
      entry.ways.map(({ from, gates }) =>
        from ? [...readGates(from), ...gates.slice(1)] : gates,
      ),
    ));
  const isMovable = ({ ways }: SlotEntry): boolean =>
    ways.length > 1 ||
    ways.some((way) => way.isMovable || (way.from && isMovable(way.from)));
  const declarations: PropertyDeclaration[] = [];
  for (const entry of entries.values()) {
    const { declaration, fragment, ways } = entry;
    const gates = readGates(entry);
    fragment.gates = gates.slice();
    for (const way of ways)
      if (way.holder) fragment.ways.push(readWay(way, way.holder));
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
    declarations.push(declaration);
  }
  return declarations;
}
