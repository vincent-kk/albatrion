import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type {
  ContributionInput,
  EdgeInput,
} from '../../../../structures/contract/types/graphInput';
import type {
  PlacedStanding,
  RootStanding,
} from '../../../../structures/graph/types/relation';
import type {
  SlotStandings,
  WalkedAround,
} from '../../../../structures/graph/types/graphAdmission';
import type { SlotWalk } from '../../../../structures/graph/types/selection';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';
import { extendStanding } from '../../../../structures/state/utils/selections/extendStanding';
import { matchesGate } from '../../../../structures/state/utils/selections/matchesGate';
import { walkSlot } from '../../../../structures/state/utils/selections/walkSlot';
import { readInstanceHolder } from '../instances/readInstanceHolder';

/** Annotates the maps; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByRoot = Map<number, PlacedStanding>;
/** The same by the ways of an address. */
type StandingsByWalk = Map<SlotWalk, SlotStandings>;

/** Reads the rank of a declaration of a field in the whole form, by its last open way. */
export type RankReader = (
  id: number,
  edge: EdgeInput,
  contribution: ContributionInput,
) => readonly number[];

/**
 * Create a reader of the ranks that declarations have in the whole form while the decisions of a state are in effect. A
 * template tells where its declarations stand below its root, and each place where the root stands, up to the form.
 * @param state - The state; read only. The reader keeps what it met, so it serves until a decision changes.
 */
export function createRankReader(state: State): RankReader {
  const known = new Map<InstanceMap, StandingsByRoot>();
  const slots = new Map<InstanceMap, StandingsByWalk>();
  const place = (
    instance: InstanceMap,
    standing: RootStanding,
    end: 'first' | 'last',
  ): Standing =>
    standing.root < 0
      ? standing
      : extendStanding(readAround(instance, standing.root)[end], standing);
  const readAround = (instance: InstanceMap, root: number): PlacedStanding => {
    const byRoot: StandingsByRoot = known.get(instance) ?? new Map();
    known.set(instance, byRoot);
    const met = byRoot.get(root);
    if (met) return met;
    const { walked } = state.contentTemplate[instance[0]].standings!;
    const around = walked.has(root)
      ? walkAround(instance, root)
      : readHead(instance, root);
    byRoot.set(root, around);
    return around;
  };
  const walk = (
    instance: InstanceMap,
    { walk: ways, contributions }: WalkedAround,
  ): SlotStandings => {
    const byWalk: StandingsByWalk = slots.get(instance) ?? new Map();
    slots.set(instance, byWalk);
    const met = byWalk.get(ways);
    if (met) return met;
    const holds = (gate: Parameters<typeof matchesGate>[2]) =>
      matchesGate(state, instance, gate);
    const applied = contributions.flatMap(({ guards }, node) =>
      guards.every(holds) ? [node] : [],
    );
    const { standings } = walkSlot(ways, applied, holds, {
      place: (standing, end) => place(instance, standing, end),
      isSeveral: (around) => readAround(instance, around).isSeveral,
    });
    byWalk.set(ways, standings);
    return standings;
  };
  const walkAround = (instance: InstanceMap, root: number): PlacedStanding => {
    const around =
      state.contentTemplate[instance[0]].standings!.walked.get(root)!;
    const { nodes } = around;
    const standings = walk(instance, around);
    const node = nodes.find((each) => standings.has(each));
    if (node !== undefined) return standings.get(node)!;
    // Nothing below a declaration that does not apply runs, so any of its ways will do.
    const way = around.walk.ways[nodes[0]].find(({ standing }) => standing);
    const { standing = { root: -1, rank: [], depths: [0], position: 0 } } = way ?? {};
    const at = place(instance, standing, 'last');
    return { first: at, last: at, isSeveral: false };
  };
  /** Read where a declaration at the root of a template stands, from the instance that holds the place. */
  const readHead = (instance: InstanceMap, root: number): PlacedStanding => {
    const holder = readInstanceHolder(state, instance);
    const graph = state.template[holder];
    const local = state.local[holder];
    const position =
      holder === instance[0]
        ? 0
        : Math.min(
            state.pos[state.slot[instance[0]]],
            graph.prefix[local]?.length ?? 0,
          );
    const standing = graph.placedHeads!.get(local)![position].standings[root];
    const enclosing = state.instanceMap[holder];
    return {
      first: place(enclosing, standing, 'first'),
      last: place(enclosing, standing, 'last'),
      isSeveral:
        standing.root >= 0 && readAround(enclosing, standing.root).isSeveral,
    };
  };
  return (id, edge, contribution) => {
    const { standings } = state.template[id];
    const standing = standings!.find(state.local[id], edge, contribution);
    return place(state.instanceMap[id], standing, 'last').rank;
  };
}
