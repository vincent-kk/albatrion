import { rebaseStanding } from '../../../../../../../../foundations/utils/ranks/rebaseStanding';
import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type {
  ContributionInput,
  GraphInput,
} from '../../../../../../structures/contract/types/graphInput';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';

/** The declarations at the root of a template that others follow (`splitRuns`), at the place it was compiled for and here. */
interface RootHeads {
  readonly compiled: readonly ContributionInput[];
  /** The last one of an address counts. */
  readonly here: readonly ContributionInput[];
}

/**
 * Express where a declaration of a template stands at another place that uses it. Both places bring the same declarations to
 * the root of the template, each where it stands there, and everything below follows the one it extends.
 * @param ranks - Reads the rank of a declaration.
 * @param standing - Where it stands below the edge the template was compiled with.
 * @param heads - What it can extend.
 * @param isPlaced - Whether it is a declaration the holder states for the edge, and not below it.
 * @returns Where it stands below the edge that is here.
 */
export function moveStanding(
  ranks: Pick<GraphInput, 'readRank'>,
  standing: Standing,
  { compiled, here }: RootHeads,
  isPlaced: boolean,
): Standing {
  const standingsHere = new Map(
    here
      .filter((head) => isStatedByHolder(head) === isPlaced)
      .map((head) => [head.schemaPath, readStanding(ranks, head)]),
  );
  const shared = compiled.filter(
    (head) =>
      isStatedByHolder(head) === isPlaced && standingsHere.has(head.schemaPath),
  );
  const template = shared.map((head) => readStanding(ranks, head));
  const place = shared.map(({ schemaPath }) => standingsHere.get(schemaPath)!);
  return rebaseStanding(standing, {
    template: template.map(({ rank }) => rank),
    place: place.map(({ rank }) => rank),
    depths: {
      template: template.map(({ depths }) => depths),
      place: place.map(({ depths }) => depths),
    },
  });
}

/** Tell a declaration the holder of a field states for it, whose rank is one of the holder. */
const isStatedByHolder = ({ host }: ContributionInput): boolean =>
  host.climbSteps > 0;
