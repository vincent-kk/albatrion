import type { AnalysisContext } from '../../../../types/analysis';
import type { Slot, SlotEntry } from '../../../types/slot';
import { givesChildren } from '../utils/givesChildren';
import { isOpenAlternative } from '../utils/isOpenAlternative';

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
  // A sole declaration has no order, and `readLayoutPlaces` asks for none.
  if (entries.size < 2) return;
  const placed = new Set<SlotEntry>();
  // What a way inside an open alternative leaves out can still come by one outside, so each is followed once.
  const [outside, inside] = [new Set<SlotEntry>(), new Set<SlotEntry>()];
  const lay = (entry: SlotEntry, isAround: boolean): void => {
    const { declaration, target, pieces } = entry;
    if (!givesChildren(context.gateWays, declaration, isAround)) return;
    const isInside = isAround || isOpenAlternative(declaration);
    if (outside.has(entry) || (isInside && inside.has(entry))) return;
    (isInside ? inside : outside).add(entry);
    if (target) lay(target, isInside);
    placed.add(entry);
    pieces.forEach((piece) => lay(piece, isInside));
  };
  inputs
    .map((input, index) => ({ ...input, place: input.layoutPlace ?? index }))
    .sort((left, right) => left.place - right.place)
    .forEach(({ entry }) => lay(entry, false));
  // What gives no children comes last, where its place says nothing.
  const order = [...new Set([...placed, ...entries.values()])];
  if ([...entries.values()].every((entry, index) => entry === order[index])) return;
  const places: LayoutPlaces = (context.layoutPlaces ??= new Map());
  order.forEach(({ declaration }, place) => places.set(declaration.id, place));
}
