import type { AnalysisContext } from '../../../../types/analysis';
import type { Slot, SlotEntry } from '../../../types/slot';
import { givesChildren } from '../utils/givesChildren';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type LayoutPlaces = Map<number, number>;

/** An input of an address with the place of what states it. */
interface PlacedInput {
  readonly entry: SlotEntry;
  /** Among the declarations around the address, when that is not the order of the inputs. */
  readonly layoutPlace?: number;
}

/**
 * Note the order in which the declarations of an address lay out its fields: the whole target of a `$ref` with its pieces, the
 * declaration that refers to it, then the pieces of that one. Each stands where the first way leads to it that can give children,
 * whether or not the way is ever open.
 * @param context - Construction state; keeps the places where they are not the order of the declarations.
 * @param slot - The declarations of the address.
 * @param inputs - The inputs of the address in total order.
 */
export function noteLayoutPlaces(
  context: AnalysisContext,
  { entries }: Slot,
  inputs: readonly PlacedInput[],
): void {
  const placed = new Set<SlotEntry>();
  const met = new Set<SlotEntry>();
  const lay = (entry: SlotEntry): void => {
    if (met.has(entry) || !givesChildren(context.gateWays, entry.declaration)) return;
    met.add(entry);
    if (entry.target) lay(entry.target);
    placed.add(entry);
    entry.pieces.forEach(lay);
  };
  inputs
    .map((input, index) => ({ ...input, place: input.layoutPlace ?? index }))
    .sort((left, right) => left.place - right.place)
    .forEach(({ entry }) => lay(entry));
  // What gives no children comes last, where its place says nothing.
  const order = [...new Set([...placed, ...entries.values()])];
  if ([...entries.values()].every((entry, index) => entry === order[index])) return;
  const places: LayoutPlaces = (context.layoutPlaces ??= new Map());
  order.forEach(({ declaration }, place) => places.set(declaration.id, place));
}
