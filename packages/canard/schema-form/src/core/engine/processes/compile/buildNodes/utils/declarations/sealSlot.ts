import { joinGates } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type { Slot, SlotEntry } from '../../types/slot';
import { collectFieldActiveGates } from '../gates/collectFieldActiveGates';
import { listOwners } from './sealSlot/listOwners';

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
  return entries.map((entry) => {
    const { declaration, fragment } = entry;
    const gates = readGates(context.gateWays, entry);
    fragment.gates = gates.slice();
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
    return declaration;
  });
}

/** Read the conditions of a declaration. The first condition of a way from another one stands for all conditions of that one. */
const readGates = (known: AnalysisContext['gateWays'], entry: SlotEntry): readonly BlueprintGate[] =>
  (entry.gates ??=
    entry.ways.length === 1 && !entry.ways[0].from
      ? entry.ways[0].gates
      : joinGates(
          known,
          entry.declaration.schemaPath,
          entry.ways.map(({ from, gates }) => (from ? [...readGates(known, from), ...gates.slice(1)] : gates)),
        ));

/** Tell whether a declaration can stand at several places: it has several ways, or what leads to it can. */
const isMovable = (entry: SlotEntry): boolean =>
  (entry.isMovable ??=
    entry.ways.length > 1 || entry.ways.some((way) => way.isMovable || (way.from && isMovable(way.from))));
