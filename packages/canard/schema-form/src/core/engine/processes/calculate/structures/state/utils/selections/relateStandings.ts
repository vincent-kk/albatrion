import type {
  PlaceOrder,
  PlacedStanding,
  Relation,
  RootStanding,
} from '../../../graph/types/relation';
import { relateBelow } from '../../../graph/utils/relations/relateBelow';

/** Reads where a declaration stands at a place, by the occurrence that holds it; undefined while nothing decided it. */
export type StandingReader = (occurrence: number) => PlacedStanding | undefined;

/** Declarations that extend the same one, or none. */
const BESIDE: Relation = {
  authoredOrder: 0,
  settingOrder: 0,
  referenceOrder: 0,
  besideOrder: 0,
};
const BEFORE: Relation = { ...BESIDE, authoredOrder: -1, settingOrder: -1 };
const BEHIND: Relation = { ...BESIDE, authoredOrder: 1, settingOrder: 1 };

/**
 * Tell how two declarations of a template stand to each other at its place.
 * @param one - Where the first one stands in the template.
 * @param other - Where the second one stands.
 * @param order - How the root declarations they extend stand to each other.
 * @param read - Reads where a root declaration stands at the place.
 */
export function relateStandings(
  one: RootStanding,
  other: RootStanding,
  { groups, compiled, read: occurrences }: PlaceOrder,
  read: StandingReader,
): Relation {
  const place = (root: number): PlacedStanding => {
    const occurrence = occurrences.get(root);
    return (occurrence !== undefined && read(occurrence)) || compiled[root];
  };
  return relateBelow(
    relateRoots(
      { root: one.root, group: groups[one.root] ?? -1 },
      { root: other.root, group: groups[other.root] ?? -1 },
      () => relatePlaced(place(one.root), place(other.root)),
    ),
    one,
    other,
  );
}

/** Tell how two declarations at the root of one template stand to each other. */
const relatePlaced = (one: PlacedStanding, other: PlacedStanding): Relation =>
  relateBelow(
    relateRoots(one, other, () => relatePlaced(one.above!, other.above!)),
    one,
    other,
  );

/** Relate the root declarations that two declarations extend; those of one group by where each one stands. */
const relateRoots = (
  one: Pick<PlacedStanding, 'root' | 'group'>,
  other: Pick<PlacedStanding, 'root' | 'group'>,
  relateInGroup: () => Relation,
): Relation => {
  if (one.root === other.root) return BESIDE;
  if (one.group !== other.group)
    return one.group < other.group ? BEFORE : BEHIND;
  return relateInGroup();
};
