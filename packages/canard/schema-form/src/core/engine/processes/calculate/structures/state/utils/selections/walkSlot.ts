import type { OpenAlternative } from '../../../../../../structures/blueprint';
import type {
  Arrival,
  WalkGraph,
} from '../../../../../../foundations/utils/walks/types/walkGraph';
import { walkAuthored } from '../../../../../../foundations/utils/walks/walkAuthored';
import { walkWritten } from '../../../../../../foundations/utils/walks/walkWritten';
import { walkSettings } from '../../../../../../foundations/utils/walks/walkSettings';
import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type { PlacedStanding, RootStanding } from '../../../graph/types/relation';
import type {
  GateCoordinate,
  SlotWalk,
  WalkWay,
} from '../../../graph/types/selection';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByNode = Map<number, PlacedStanding>;

/** Where one candidate holds all declarations, none lacks a way. */
const NONE: ReadonlySet<number> = new Set();

/** Tells where the declarations around an address stand. */
export interface Surroundings {
  /** Express where a declaration stands below the first or the last open way of the one around it. */
  readonly place: (standing: RootStanding, end: 'first' | 'last') => Standing;
  /** Tell whether the declaration around it, by its index in the template, has more than one open way. */
  readonly isSeveral: (root: number) => boolean;
}

/** Where a way to a contribution comes from outside of its address, and what it adds there. */
export interface Entrance {
  /** Where the declaration stands that the way begins at, as the template tells it. */
  readonly standing: RootStanding;
  /** The steps from there to the contribution. */
  readonly steps: readonly number[];
}

/** The contributions of an address that apply, by position. */
export interface WalkedSlot {
  /** Where each stands, in the order they are written. */
  readonly standings: ReadonlyMap<number, PlacedStanding>;
  /** Read how the first or the last open way comes to one that applies. */
  readonly readEntrance: (node: number, end: 'first' | 'last') => Entrance;
  /** In the order in which their settings replace each other. */
  readonly settings: readonly number[];
  /** Read the ranks of their last ways as they are written, in this order. It takes a walk of its own. */
  readonly readWritten: () => ReadonlyMap<number, readonly number[]>;
  /**
   * Read where each stands for the order of the names it gives: at its first way, of two at one rank by the one that more references
   * lead to, so that the names of a target come before those beside the reference.
   * @param place - Expresses a standing by where the one around it stands for its names.
   */
  readonly readNames: (
    place: (standing: RootStanding) => Standing,
  ) => ReadonlyMap<number, Standing>;
  /** Read where each stands by its first way outside of every open alternative; those without such a way are absent. */
  readonly readOutside: () => ReadonlyMap<number, Standing>;
  /**
   * Of the copies of a declaration that candidates of several kinds hold, those whose candidate lacks its first open way. It has the
   * declaration by a later way alone.
   */
  readonly later: ReadonlySet<number>;
  /** Read the open alternatives around one by its open ways, undefined for a way that none holds. */
  readonly readWithin: (node: number) => readonly (OpenAlternative | undefined)[];
}

/**
 * Walk the open ways of an address: where each contribution that applies stands by its first way and by its last one.
 * @param walk - The ways to the contributions.
 * @param applied - The positions of the contributions that apply.
 * @param areHeld - Tells whether every condition of a list holds.
 * @param surroundings - Where the declarations around stand.
 * @returns The contributions that apply, in both orders.
 */
export function walkSlot(
  { ways, count, copies, holders, opens, bare, askedGates }: SlotWalk,
  applied: readonly number[],
  areHeld: (guards: readonly GateCoordinate[]) => boolean,
  { place, isSeveral: isSeveralAround }: Surroundings,
): WalkedSlot {
  const isApplied = new Set(applied);
  /** The position that stands for a declaration in the ways. */
  const firstOf = new Map(
    [...(copies ?? [])].flatMap(([first, all]) =>
      all.map((node) => [node, first] as const),
    ),
  );
  /** List the positions of a declaration that apply, without those whose candidate lacks every open way to it. */
  const listCopies = (first: number): readonly number[] => {
    const all = (copies?.get(first) ?? [first]).filter((node) => isApplied.has(node));
    const reached = all.length > 1 ? all.filter(isReached) : all;
    return reached.length > 0 ? reached : all;
  };
  const passed: (boolean | undefined)[] = ways.map((_, node) =>
    node < count ? false : undefined,
  );
  const lets = (node: number): boolean => {
    if (!askedGates?.has(node)) return true;
    const guards = askedGates.get(node);
    return guards !== undefined && areHeld(guards);
  };
  // Where some ways give no children, one that applies can still come by such ways alone.
  for (const node of applied)
    passed[firstOf.get(node) ?? node] = askedGates ? undefined : true;
  // What a leaf leaves to the validator is no contribution, and leads to some all the same.
  const isPassed = (node: number): boolean =>
    (passed[node] ??=
      lets(node) &&
      ways[node].some((way) => isOpen(way) && areHeld(way.guards)));
  const isOpen = ({ from }: WalkWay): boolean =>
    from === undefined || isPassed(from);
  const open = ways.map((each, node) => {
    if ((firstOf.get(node) ?? node) !== node || !isPassed(node)) return [];
    return each.length === 1
      ? each
      : each.filter((way) => isOpen(way) && areHeld(way.guards));
  });
  /** Tell whether an open way to a declaration lies in the candidate that holds it at this position. */
  const isReached = answerOnce((node) => {
    const held = holders?.get(node);
    if (!held) return true;
    const first = firstOf.get(node) ?? node;
    return open[first].some((way) => {
      if (way.from === undefined) return true;
      const holder = held[ways[first].indexOf(way)];
      return holder !== undefined && isReached(holder);
    });
  });
  const targets: (number | undefined)[] = ways.map(() => undefined);
  const pieces = ways.map((): { node: number; place: readonly [number, number] }[] => []);
  open.forEach((each, node) => {
    for (const { from, place: at } of each) {
      if (from === undefined) continue;
      if (at) pieces[from].push({ node, place: at });
      else targets[from] = node;
    }
  });
  const graph: WalkGraph<number> = {
    readTarget: (node) => targets[node],
    readPieces: (node) => pieces[node],
    isBareReference: (node) => bare.has(node),
  };
  const entrances = open.flatMap((each, node) =>
    each.flatMap(({ standing }) => (standing ? [{ node, standing }] : [])),
  );
  const listArrivals = (
    express: (standing: RootStanding) => Standing,
  ): Arrival<number>[] =>
    entrances.map(({ node, standing }) => {
      const { rank, depths } = express(standing);
      return { node, rank, hops: depths };
    });
  const earliest = listArrivals((standing) => place(standing, 'first'));
  const first = walkAuthored(earliest, graph, false);
  /** Tell whether the first open way to a declaration lies in the candidate that holds it at this position. */
  const isFirstHeld = answerOnce((node) => {
    const source = firstOf.get(node) ?? node;
    const { from, place: at } = first.get(source) ?? {};
    const held = from && holders?.get(node);
    if (!held) return true;
    const way = ways[source].findIndex(
      (each) => each.from === from.node && each.place === at,
    );
    const holder = held[way];
    return holder !== undefined && isFirstHeld(holder);
  });
  const written = [...first.keys()];
  // Of two that nothing else tells apart the one written later gives its settings, and the first arrival counts there.
  const latest = listArrivals((standing) => place(standing, 'last'));
  const last = walkSettings(
    latest.slice().sort(
      (left, right) => written.indexOf(right.node) - written.indexOf(left.node),
    ),
    graph,
  );
  const several = new Map<number, boolean>();
  const isSeveral = (node: number): boolean => {
    const knownAnswer = several.get(node);
    if (knownAnswer !== undefined) return knownAnswer;
    const [way, second] = open[node];
    const hasSeveralWays =
      second !== undefined ||
      (way.standing
        ? way.standing.root >= 0 && isSeveralAround(way.standing.root)
        : isSeveral(way.from!));
    several.set(node, hasSeveralWays);
    return hasSeveralWays;
  };
  const around = new Map<number, ReadonlySet<OpenAlternative | undefined>>();
  const readWithin = (node: number): ReadonlySet<OpenAlternative | undefined> => {
    const known = around.get(node);
    if (known) return known;
    const found = new Set(
      open[node].flatMap(({ from }) => {
        if (from === undefined) return [undefined];
        const alternative = opens[from];
        return alternative ? [alternative] : [...readWithin(from)];
      }),
    );
    around.set(node, found);
    return found;
  };
  const standings: StandingsByNode = new Map();
  for (const [node, { rank, hops }] of first) {
    const end = last.get(node)!;
    const standing = {
      first: { rank, depths: hops },
      last: { rank: end.rank, depths: end.hops },
      isSeveral: isSeveral(node),
    };
    for (const copy of listCopies(node)) standings.set(copy, standing);
  }
  return {
    standings,
    readEntrance: (node, end) => {
      const [arrivals, ends] = end === 'first' ? [earliest, first] : [latest, last];
      const arrival = ends.get(firstOf.get(node) ?? node)!;
      let entered = arrival;
      while (entered.from) entered = entered.from;
      return {
        standing: entrances[arrivals.indexOf(entered)].standing,
        steps: arrival.rank.slice(entered.rank.length),
      };
    },
    settings: [...last.keys()].flatMap(listCopies),
    later: holders
      ? new Set([...standings.keys()].filter((node) => !isFirstHeld(node)))
      : NONE,
    readWritten: () =>
      new Map(
        [...walkWritten(latest, graph)].flatMap(([node, { rank }]) =>
          listCopies(node).map((copy) => [copy, rank] as const),
        ),
      ),
    readNames: (express) =>
      new Map(
        [...walkAuthored(listArrivals(express), graph, true)].flatMap(
          ([node, { rank, hops }]) =>
            listCopies(node).map((copy) => [copy, { rank, depths: hops }]),
        ),
      ),
    readOutside: () =>
      new Map(
        [
          ...walkAuthored(
            earliest,
            {
              ...graph,
              readPieces: (node) =>
                pieces[node].filter((piece) => !opens[piece.node]),
            },
            false,
          ),
        ].flatMap(([node, { rank, hops }]) =>
          listCopies(node).map((copy) => [copy, { rank, depths: hops }]),
        ),
      ),
    readWithin: (node) => [...readWithin(firstOf.get(node) ?? node)],
  };
}

/**
 * Keep the answers about positions for one walk. Candidates lie in one another, so what is asked of one is asked of all around it.
 * @param ask - Answers for a position; it may ask for others that hold it.
 */
function answerOnce(ask: (node: number) => boolean): (node: number) => boolean {
  const known = new Map<number, boolean>();
  return (node) => {
    const answer = known.get(node) ?? ask(node);
    known.set(node, answer);
    return answer;
  };
}
