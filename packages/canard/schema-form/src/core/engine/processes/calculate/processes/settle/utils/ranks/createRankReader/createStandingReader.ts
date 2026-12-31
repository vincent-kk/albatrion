import { nameFact } from '../../../../../../../foundations/utils/cache/nameFact';
import { shortenStandings } from '../../../../../../../foundations/utils/ranks/shortenStandings';
import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { WalkedAround } from '../../../../../structures/graph/types/graphAdmission';
import type {
  PlacedStanding,
  RootStanding,
} from '../../../../../structures/graph/types/relation';
import type {
  GateCoordinate,
  SlotWalk,
} from '../../../../../structures/graph/types/selection';
import { listGuards } from '../../../../../structures/graph/utils/walks/listGuards';
import type { InstanceMap } from '../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../structures/state/types/state';
import { extendStanding } from '../../../../../structures/state/utils/selections/extendStanding';
import { matchesGate } from '../../../../../structures/state/utils/selections/matchesGate';
import {
  type Entrance,
  type WalkedSlot,
  walkSlot,
} from '../../../../../structures/state/utils/selections/walkSlot';
import { createKeeper } from '../createKeeper';
import { createEqualKeeper } from './createEqualKeeper';
import { findHeads } from './findHeads';
import { findOwnStanding } from './findOwnStanding';
import { freeWays } from './freeWays';

/** The ways and the contributions of an address. */
type Address = Pick<WalkedAround, 'walk' | 'contributions'>;

/** The declarations at the root of a template at one place. */
type Heads = readonly RootStanding[];

/** What decides the result of a walk. */
interface Questions {
  /** The conditions that the walk asks. */
  readonly guards: readonly GateCoordinate[];
  /** The declarations around that ways come from, by index in the template. */
  readonly roots: readonly number[];
}

/** What a declaration around extends. */
export interface Origin extends Entrance {
  /** The instance in which `standing` is told. */
  readonly instance: InstanceMap;
  /** Which open way of what it extends counts. */
  readonly end: 'first' | 'last';
}

/** Reads where declarations stand to each other within an instance, by ranks that say nothing outside of it. */
export interface StandingReader {
  /** Read where the declarations of an address stand for the order of the names they give, by position. */
  readonly readNames: (
    instance: InstanceMap,
    address: Address,
  ) => ReadonlyMap<number, Standing>;
  /** Read what a declaration around, by its index in the template, extends by its first or its last open way. */
  readonly readOrigin: (
    instance: InstanceMap,
    root: number,
    end: 'first' | 'last',
  ) => Origin;
}

/**
 * Create a reader of where the declarations of an instance stand to each other while the decisions of a state are in effect. The
 * instance around tells each one where the roots of its template stand, in ranks written shorter (`shortenStandings`). These are
 * the same for all that are told the same, so the rows of a list and the levels of a recursion walk an address once as long as
 * its conditions have the same answers.
 * @param state - The state; read only. The reader keeps what it met, so it serves until a decision changes.
 */
export function createStandingReader(state: State): StandingReader {
  const keepAround = createKeeper<InstanceMap, number, PlacedStanding>();
  const keepNamesAround = createKeeper<InstanceMap, number, Standing>();
  const keepHeads = createKeeper<Heads, string, readonly PlacedStanding[]>();
  const keepHeadNames = createKeeper<Heads, string, readonly Standing[]>();
  const keepQuestions = createKeeper<SlotWalk, Address['contributions'], Questions>();
  const keepFreed = createKeeper<SlotWalk, WalkedAround, WalkedAround>();
  const keepRead = createKeeper<InstanceMap, SlotWalk, WalkedSlot>();
  const keepSlot = createKeeper<SlotWalk, string, WalkedSlot>();
  const keepNames = createKeeper<WalkedSlot, string, ReadonlyMap<number, Standing>>();
  const keepPlaced = createEqualKeeper<PlacedStanding>();
  const keepName = createEqualKeeper<Standing>();

  const readWalked = (instance: InstanceMap, root: number) =>
    state.contentTemplate[instance[0]].standings!.walkedDeclarations.get(root);
  const readQuestions = (address: Address): Questions =>
    keepQuestions(address.walk, address.contributions, () => ({
      guards: listGuards(address),
      roots: listRoots(address.walk),
    }));

  const readHeads = (instance: InstanceMap): readonly PlacedStanding[] => {
    const { standings, enclosingInstance } = findHeads(state, instance);
    const around = standings.map(({ root }) =>
      root < 0 ? undefined : readAround(enclosingInstance, root),
    );
    return keepHeads(standings, around.map(nameFact).join(), () => {
      const [first, last] = (['first', 'last'] as const).map((end) =>
        shortenHeads(standings, around.map((each) => each?.[end])),
      );
      return first.map((_, at) =>
        keepPlaced({
          first: first[at],
          last: last[at],
          isSeveral: around[at]?.isSeveral === true,
        }),
      );
    });
  };
  const readHeadNames = (instance: InstanceMap): readonly Standing[] => {
    const { standings, enclosingInstance } = findHeads(state, instance);
    const around = standings.map(({ root }) =>
      root < 0 ? undefined : readNamesAround(enclosingInstance, root),
    );
    return keepHeadNames(standings, around.map(nameFact).join(), () =>
      shortenHeads(standings, around).map(keepName),
    );
  };

  const readSlot = (instance: InstanceMap, address: Address): WalkedSlot =>
    keepRead(instance, address.walk, () => {
      const { walk, contributions } = address;
      const { guards, roots } = readQuestions(address);
      const holds = (gate: GateCoordinate): boolean =>
        matchesGate(state, instance, gate);
      const name = [
        ...guards.map((gate) => Number(holds(gate))),
        ...roots.map((root) => nameFact(readAround(instance, root))),
      ].join();
      return keepSlot(walk, name, () =>
        walkSlot(
          walk,
          contributions.flatMap((each, node) =>
            each.guards.every(holds) ? [node] : [],
          ),
          (guards) => guards.every(holds),
          {
            place: (standing, end) => {
              const { root } = standing;
              return root < 0
                ? standing
                : extendStanding(readAround(instance, root)[end], standing);
            },
            isSeveral: (root) => readAround(instance, root).isSeveral,
          },
        ),
      );
    });
  /**
   * Find a declaration among those of its address. A condition of its own can keep it from applying, or have failed; it stands where it
   * would without that condition then. Undefined where what holds it does not apply.
   */
  const findApplied = (instance: InstanceMap, walked: WalkedAround) => {
    const find = (address: WalkedAround) => {
      const slot = readSlot(instance, address);
      const node = address.nodes.find((each) => slot.standings.has(each));
      return node === undefined ? undefined : { slot, node };
    };
    return (
      find(walked) ??
      find(keepFreed(walked.walk, walked, () => freeWays(walked)))
    );
  };

  const readAround = (instance: InstanceMap, root: number): PlacedStanding =>
    keepAround(instance, root, () => {
      const walked = readWalked(instance, root);
      if (!walked) return readHeads(instance)[root];
      const found = findApplied(instance, walked);
      if (found) return found.slot.standings.get(found.node)!;
      const own = findOwnStanding(walked);
      const at =
        own.root < 0
          ? own
          : extendStanding(readAround(instance, own.root).last, own);
      return keepPlaced({ first: at, last: at, isSeveral: false });
    });
  const readNamesAround = (instance: InstanceMap, root: number): Standing =>
    keepNamesAround(instance, root, () => {
      const walked = readWalked(instance, root);
      if (!walked) return readHeadNames(instance)[root];
      const names = readNames(instance, walked);
      const node = walked.nodes.find((each) => names.has(each));
      return node === undefined
        ? keepName(placeNames(instance, findOwnStanding(walked)))
        : names.get(node)!;
    });
  const placeNames = (
    instance: InstanceMap,
    standing: RootStanding,
  ): Standing =>
    standing.root < 0
      ? standing
      : extendStanding(readNamesAround(instance, standing.root), standing);
  const readNames: StandingReader['readNames'] = (instance, address) => {
    const slot = readSlot(instance, address);
    const { roots } = readQuestions(address);
    const name = roots.map((root) => nameFact(readNamesAround(instance, root)));
    return keepNames(slot, name.join(), () =>
      slot.readNames((standing) => placeNames(instance, standing)),
    );
  };

  return {
    readNames,
    readOrigin: (instance, root, end) => {
      const walked = readWalked(instance, root);
      if (!walked) {
        const { standings, enclosingInstance } = findHeads(state, instance);
        return { instance: enclosingInstance, standing: standings[root], steps: [], end };
      }
      const found = findApplied(instance, walked);
      return found
        ? { instance, ...found.slot.readEntrance(found.node, end), end }
        : { instance, standing: findOwnStanding(walked), steps: [], end: 'last' };
    },
  };
}

/** List the declarations around that the ways of an address come from, each once. */
const listRoots = ({ ways }: SlotWalk): readonly number[] => [
  ...new Set(
    ways.flat().flatMap(({ standing }) =>
      standing && standing.root >= 0 ? [standing.root] : [],
    ),
  ),
];

/** Write where the roots of a template stand shorter, each below what it extends in the enclosing one. */
const shortenHeads = (
  heads: Heads,
  around: readonly (Standing | undefined)[],
): readonly Standing[] =>
  shortenStandings(
    heads.map((head, at) => (around[at] ? extendStanding(around[at], head) : head)),
  );
