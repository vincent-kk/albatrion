import type {
  BlueprintGate,
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../../structures/blueprint';
import { isByOneWay } from './isByOneWay';

/** The most ways that are told apart for one declaration. */
const WAYS_LIMIT = 64;

/** The step to what a reference refers to, which stands before the pieces beside the reference. */
const REFERENCE_STEP = [-1];

/** A way from the property that declares a field to a piece of it. */
interface PlacedWay {
  /** The place of the property among those that declare the field, and the steps from there. */
  readonly steps: readonly number[];
  /** The conditions met on the way. */
  readonly gates: readonly BlueprintGate[];
}

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type WaysByFragment = Map<number, readonly PlacedWay[] | undefined>;

/**
 * Create what lists the ways to the declarations of one field with their places.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations of the field, by their first way.
 * @returns A function of a fragment of the field. It gives undefined for more ways than are told apart (`WAYS_LIMIT`), and behind one of
 *   several properties that a shared definition around the field brings: its place among them differs by the way to that definition.
 */
export function createWayLister(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
): (id: number) => readonly PlacedWay[] | undefined {
  const known: WaysByFragment = new Map();
  const isPiece = (id: number) =>
    fragments[id].ways.some(({ place }) => place?.[0] !== 0);
  const properties = declarations
    .map(({ fragmentId }) => fragmentId)
    .filter((id) => !isPiece(id));
  const listWays = (id: number): readonly PlacedWay[] | undefined => {
    if (known.has(id)) return known.get(id);
    // A definition that holds itself adds no way that is not below itself.
    known.set(id, []);
    const ways = isPiece(id) ? listPieceWays(id) : listPropertyWay(id);
    known.set(id, ways);
    return ways;
  };
  const listPropertyWay = (id: number): readonly PlacedWay[] | undefined =>
    properties.length === 1 || isByOneWay(fragments, id)
      ? [{ steps: [properties.indexOf(id)], gates: fragments[id].ways.flatMap(({ gates }) => gates) }]
      : undefined;
  const listPieceWays = (id: number): readonly PlacedWay[] | undefined => {
    const all: PlacedWay[] = [];
    for (const { holderId, place = REFERENCE_STEP, gates } of fragments[id].ways) {
      const around = listWays(holderId);
      if (!around || all.length + around.length > WAYS_LIMIT) return undefined;
      for (const way of around)
        all.push({ steps: [...way.steps, ...place], gates: [...way.gates, ...gates] });
    }
    return all;
  };
  return listWays;
}
