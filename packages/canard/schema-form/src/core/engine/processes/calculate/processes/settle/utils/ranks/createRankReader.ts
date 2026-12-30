import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type {
  ContributionInput,
  EdgeInput,
} from '../../../../structures/contract/types/graphInput';
import type {
  PlacedStanding,
  RootStanding,
} from '../../../../structures/graph/types/relation';
import type { WalkedAround } from '../../../../structures/graph/types/graphAdmission';
import type { SlotWalk } from '../../../../structures/graph/types/selection';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';
import { extendStanding } from '../../../../structures/state/utils/selections/extendStanding';
import { matchesGate } from '../../../../structures/state/utils/selections/matchesGate';
import {
  type WalkedSlot,
  walkSlot,
} from '../../../../structures/state/utils/selections/walkSlot';
import { readInstanceHolder } from '../instances/readInstanceHolder';

/** Annotates the maps; an argument-less `new Map()` would be `Map<any, any>`. */
type StandingsByRoot = Map<number, PlacedStanding>;
/** The same for the names a declaration gives. */
type NamesByRoot = Map<number, Standing>;
/** What was walked in an instance, by the ways of the address. */
type SlotsByWalk = Map<SlotWalk, RankedSlot>;

/** An address with its open ways. */
interface RankedSlot extends Pick<WalkedSlot, 'standings'> {
  /** Where each declaration stands for the order of its names (`WalkedSlot.readNames`). */
  readonly names: () => ReadonlyMap<number, Standing>;
}

/** Reads where declarations stand in the whole form. */
export interface RankReader {
  /**
   * Read the rank of a declaration of a field.
   * @param end - Which open way counts: the last one for a setting, which replaces the earlier ones; the first one for a type, which
   *   narrows from where it is written first.
   */
  readonly readRank: (
    id: number,
    edge: EdgeInput,
    contribution: ContributionInput,
    end: 'first' | 'last',
  ) => readonly number[];
  /** Read where the declarations of an address stand for the order of the names they give, by position. */
  readonly readNames: (
    instance: InstanceMap,
    address: Pick<WalkedAround, 'walk' | 'contributions'>,
  ) => ReadonlyMap<number, Standing>;
}

/**
 * Create a reader of the ranks that declarations have in the whole form while the decisions of a state are in effect. A
 * template tells where its declarations stand below its root, and each place where the root stands, up to the form.
 * @param state - The state; read only. The reader keeps what it met, so it serves until a decision changes.
 */
export function createRankReader(state: State): RankReader {
  const known = new Map<InstanceMap, StandingsByRoot>();
  const named = new Map<InstanceMap, NamesByRoot>();
  const slots = new Map<InstanceMap, SlotsByWalk>();
  const readWalked = (instance: InstanceMap, root: number) =>
    state.contentTemplate[instance[0]].standings!.walked.get(root);
  const place = (
    instance: InstanceMap,
    standing: RootStanding,
    end: 'first' | 'last',
  ): Standing =>
    standing.root < 0
      ? standing
      : extendStanding(readAround(instance, standing.root)[end], standing);
  const placeNames = (
    instance: InstanceMap,
    standing: RootStanding,
  ): Standing =>
    standing.root < 0
      ? standing
      : extendStanding(readNamesAround(instance, standing.root), standing);
  const readAround = (instance: InstanceMap, root: number): PlacedStanding => {
    const byRoot: StandingsByRoot = known.get(instance) ?? new Map();
    known.set(instance, byRoot);
    const met = byRoot.get(root);
    if (met) return met;
    const walked = readWalked(instance, root);
    const around = walked
      ? walkAround(instance, walked)
      : readHead(instance, root);
    byRoot.set(root, around);
    return around;
  };
  const readNamesAround = (instance: InstanceMap, root: number): Standing => {
    const byRoot: NamesByRoot = named.get(instance) ?? new Map();
    named.set(instance, byRoot);
    const met = byRoot.get(root);
    if (met) return met;
    const walked = readWalked(instance, root);
    const names = walked && walk(instance, walked).names();
    const node = walked?.nodes.find((each) => names!.has(each));
    const { standing, enclosing } = walked
      ? { standing: findOwnStanding(walked), enclosing: instance }
      : findHead(instance, root);
    const around =
      node === undefined ? placeNames(enclosing, standing) : names!.get(node)!;
    byRoot.set(root, around);
    return around;
  };
  const walk = (
    instance: InstanceMap,
    { walk: ways, contributions }: Pick<WalkedAround, 'walk' | 'contributions'>,
  ): RankedSlot => {
    const byWalk: SlotsByWalk = slots.get(instance) ?? new Map();
    slots.set(instance, byWalk);
    const met = byWalk.get(ways);
    if (met) return met;
    const holds = (gate: Parameters<typeof matchesGate>[2]) =>
      matchesGate(state, instance, gate);
    const applied = contributions.flatMap(({ guards }, node) =>
      guards.every(holds) ? [node] : [],
    );
    const { standings, readNames } = walkSlot(ways, applied, holds, {
      place: (standing, end) => place(instance, standing, end),
      isSeveral: (around) => readAround(instance, around).isSeveral,
    });
    let names: ReadonlyMap<number, Standing> | undefined;
    const slot = {
      standings,
      names: () =>
        (names ??= readNames((standing) => placeNames(instance, standing))),
    };
    byWalk.set(ways, slot);
    return slot;
  };
  const walkAround = (
    instance: InstanceMap,
    walked: WalkedAround,
  ): PlacedStanding => {
    const { standings } = walk(instance, walked);
    const node = walked.nodes.find((each) => standings.has(each));
    if (node !== undefined) return standings.get(node)!;
    // A condition of its own keeps it from applying, or has failed. It stands where it would without that condition.
    const freed = walk(instance, freeWays(walked)).standings;
    const own = walked.nodes.find((each) => freed.has(each));
    if (own !== undefined) return freed.get(own)!;
    const at = place(instance, findOwnStanding(walked), 'last');
    return { first: at, last: at, isSeveral: false };
  };
  /** Find where a declaration at the root of a template stands, from the instance that holds the place. */
  const findHead = (instance: InstanceMap, root: number) => {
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
    return {
      standing: graph.placedHeads!.get(local)![position].standings[root],
      enclosing: state.instanceMap[holder],
    };
  };
  const readHead = (instance: InstanceMap, root: number): PlacedStanding => {
    const { standing, enclosing } = findHead(instance, root);
    return {
      first: place(enclosing, standing, 'first'),
      last: place(enclosing, standing, 'last'),
      isSeveral:
        standing.root >= 0 && readAround(enclosing, standing.root).isSeveral,
    };
  };
  return {
    readRank: (id, edge, contribution, end) => {
      const { standings } = state.template[id];
      const standing = standings!.find(state.local[id], edge, contribution);
      return place(state.instanceMap[id], standing, end).rank;
    },
    readNames: (instance, address) => walk(instance, address).names(),
  };
}

/** Find a way of a declaration that does not apply. Nothing below it runs, so any one will do. */
function findOwnStanding({ walk, nodes }: WalkedAround): RootStanding {
  const way = walk.ways[nodes[0]].find(({ standing }) => standing);
  return way?.standing ?? { root: -1, rank: [], depths: [0], position: 0 };
}

/** Take the conditions of a declaration away from it and its ways; those of what holds it stay. */
function freeWays({
  walk,
  contributions,
  nodes,
}: WalkedAround): Pick<WalkedAround, 'walk' | 'contributions'> {
  const own = new Set(
    nodes.flatMap((node) => {
      const copies = [...(walk.copies?.values() ?? [])];
      return copies.find((all) => all.includes(node)) ?? [node];
    }),
  );
  const isOwn = (node: number): boolean => own.has(node);
  return {
    walk: {
      ...walk,
      ways: walk.ways.map((ways, node) =>
        isOwn(node) ? ways.map((way) => ({ ...way, guards: [] })) : ways,
      ),
    },
    contributions: contributions.map((each, node) =>
      isOwn(node) ? { ...each, guards: [] } : each,
    ),
  };
}
