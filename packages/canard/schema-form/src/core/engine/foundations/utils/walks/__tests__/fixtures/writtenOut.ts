/**
 * The orders of an address by the rule of writing every way out, kept apart from the walks they judge: this file imports
 * nothing. A declaration is a name with what it refers to and its pieces.
 */
export interface Written {
  readonly name: string;
  readonly target?: string;
  /** Whether it says something beside its reference. Without it the declaration only refers. */
  readonly states: boolean;
  readonly pieces: readonly { name: string; place: readonly [number, number] }[];
}

/** One declaration as one way brings it. */
interface Copy {
  readonly name: string;
  readonly order: readonly number[];
  readonly priority?: { holder: string; rank: readonly number[]; depths: readonly number[] };
}

const compare = (left: readonly number[], right: readonly number[]): number => {
  for (let at = 0; at < Math.min(left.length, right.length); at++)
    if (left[at] !== right[at]) return left[at] - right[at];
  return left.length - right.length;
};

/** Write out every way in the order in which it is met: a declaration, its target, its pieces. */
function writeOut(all: ReadonlyMap<string, Written>, start: string): Copy[] {
  const copies: Copy[] = [];
  const visit = (name: string, way: string, order: readonly number[], given: Copy['priority']) => {
    const { target, states, pieces } = all.get(name)!;
    const priority = given ?? (target && states ? { holder: way, rank: order, depths: [0] } : undefined);
    copies.push({ name, order, priority });
    if (target)
      visit(target, `${way}>${target}`, order, priority && {
        ...priority,
        depths: [...priority.depths.slice(0, -1), priority.depths.at(-1)! + 1],
      });
    for (const piece of pieces.slice().sort((one, other) => compare(one.place, other.place)))
      visit(piece.name, `${way}/${piece.place.join()}`, [...order, ...piece.place], priority && {
        ...priority,
        rank: [...priority.rank, ...piece.place],
        depths: [...priority.depths, 0],
      });
  };
  visit(start, start, [], undefined);
  return copies;
}

/** Among the copies of one holder, put those with more references followed first; every holder keeps its places. */
function orderSettings(authored: readonly Copy[]): Copy[] {
  const ordered = authored.slice();
  const groups = new Map<string, number[]>();
  authored.forEach(({ priority }, at) => {
    if (priority) groups.set(priority.holder, [...(groups.get(priority.holder) ?? []), at]);
  });
  for (const places of groups.values()) {
    const sorted = places.slice().sort((one, other) => {
      const [left, right] = [authored[one].priority!, authored[other].priority!];
      return compare(left.rank, right.rank) || compare(right.depths, left.depths);
    });
    places.forEach((place, at) => {
      ordered[place] = authored[sorted[at]];
    });
  }
  return ordered;
}

/** Tell the orders of an address: of the settings with each declaration at its last way, and as written at its first and at its last. */
export function orderWrittenOut(all: ReadonlyMap<string, Written>, start: string) {
  const authored = writeOut(all, start)
    .map((copy, id) => ({ ...copy, id }))
    .sort((left, right) => compare(left.order, right.order) || left.id - right.id);
  const settings = orderSettings(authored).map(({ name }) => name);
  const names = authored.map(({ name }) => name);
  return {
    ways: authored.length,
    settings: settings.filter((name, at) => settings.lastIndexOf(name) === at),
    authored: names.filter((name, at) => names.indexOf(name) === at),
    written: names.filter((name, at) => names.lastIndexOf(name) === at),
  };
}
