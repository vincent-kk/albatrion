import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type {
  ContributionInput,
  EdgeInput,
} from '../../../../structures/contract/types/graphInput';
import type { RootStanding } from '../../../../structures/graph/types/relation';
import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';
import { comparePaths } from './createRankReader/comparePaths';
import {
  createStandingReader,
  type StandingReader,
} from './createRankReader/createStandingReader';
import { flattenPath } from './createRankReader/flattenPath';
import type { RankPath } from './createRankReader/types/rankPath';
import { createKeeper } from './createKeeper';

/** A declaration of a field with the instance that the field belongs to. */
export interface PlacedDeclaration {
  /** The instance of the graph the field is in. */
  readonly instance: InstanceMap;
  /** Where the declaration stands in that graph. */
  readonly standing: RootStanding;
}

/** Reads where declarations stand in the whole form. */
export interface RankReader extends Pick<StandingReader, 'readNames'> {
  /** Find a declaration of a field, without telling where it stands in the form. */
  readonly findDeclaration: (
    id: number,
    edge: EdgeInput,
    contribution: ContributionInput,
  ) => PlacedDeclaration;
  /**
   * Compare two declarations as their settings do, by the rank of the last open way. Two that extend the same one are compared without
   * reading where that one stands, which would take a walk on every level around it.
   */
  readonly compareLast: (
    left: PlacedDeclaration,
    right: PlacedDeclaration,
  ) => number;
  /**
   * Read the rank of a declaration of a field from the root of the form.
   * @param end - Which open way counts: the last one for a setting, which replaces the earlier ones; the first one for a type, which
   *   narrows from where it is written first.
   */
  readonly readRank: (
    id: number,
    edge: EdgeInput,
    contribution: ContributionInput,
    end: 'first' | 'last',
  ) => readonly number[];
}

/**
 * Create a reader of the ranks that declarations have in the whole form while the decisions of a state are in effect. A
 * template tells where its declarations stand below its root, and each place where the root stands, up to the form. A rank is
 * kept as what it adds to the one it extends, so that a recursion does not hold every level once for each level below it.
 * @param state - The state; read only. The reader keeps what it met, so it serves until a decision changes.
 */
export function createRankReader(state: State): RankReader {
  const { readNames, readOrigin } = createStandingReader(state);
  const keepPath = createKeeper<RankPath | undefined, string, RankPath>();
  const around = {
    first: createKeeper<InstanceMap, number, RankPath>(),
    last: createKeeper<InstanceMap, number, RankPath>(),
  };
  const extendPath = (
    path: RankPath | undefined,
    steps: readonly number[],
  ): RankPath =>
    path && steps.length === 0
      ? path
      : keepPath(path, steps.join(), () => ({
          around: path,
          steps,
          depth: path ? path.depth + 1 : 0,
        }));
  const readPath = (
    { instance, standing: { root, rank } }: PlacedDeclaration,
    end: 'first' | 'last',
  ): RankPath => {
    if (root < 0) return extendPath(undefined, rank);
    const path = around[end](instance, root, () => {
      const origin = readOrigin(instance, root, end);
      return extendPath(readPath(origin, origin.end), origin.steps);
    });
    return extendPath(path, rank);
  };
  const findDeclaration: RankReader['findDeclaration'] = (
    id,
    edge,
    contribution,
  ) => ({
    instance: state.instanceMap[id],
    standing: state.template[id].standings!.find(
      state.local[id],
      edge,
      contribution,
    ),
  });
  return {
    readNames,
    findDeclaration,
    compareLast: (left, right) =>
      left.instance === right.instance &&
      left.standing.root === right.standing.root
        ? compareNumberLists(left.standing.rank, right.standing.rank)
        : comparePaths(readPath(left, 'last'), readPath(right, 'last')),
    readRank: (id, edge, contribution, end) =>
      flattenPath(readPath(findDeclaration(id, edge, contribution), end)),
  };
}
