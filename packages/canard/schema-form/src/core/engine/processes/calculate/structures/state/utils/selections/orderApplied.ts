import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
  SlotWalk,
} from '../../../graph/types/selection';
import type { StandingReader } from './placeStanding';
import { readSurroundings } from './readSurroundings';
import { walkSlot } from './walkSlot';

/** Joins the parts of a key. */
const PART_SEPARATOR = ' ';

/**
 * Put the contributions that apply at an address in the order they are written at the place, and in the one in which their
 * settings replace each other.
 * @param plan - The contributions of the address.
 * @param walk - The ways to them.
 * @param applied - The positions of those that apply, increasing.
 * @param holds - Tells whether a condition holds.
 * @param read - Reads where a declaration around stands at the place.
 */
export function orderApplied(
  { contributions, candidates }: Pick<
    SelectionPlan,
    'contributions' | 'candidates'
  >,
  walk: SlotWalk,
  applied: readonly number[],
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
): AppliedContributions {
  const { standings, settings, readWritten, later, readOutside, readWithin } =
    walkSlot(walk, applied, holds, readSurroundings(walk.order, read));
  /** Of those at one rank the ones of the first kinds of the field come first, as in a field whose order nothing changes. */
  const compareKinds = (left: number, right: number): number =>
    candidates.indexOf(contributions[left].edge) -
    candidates.indexOf(contributions[right].edge);
  const authored = [...standings.keys()].sort(
    (left, right) =>
      compareNumberLists(
        standings.get(left)!.first.rank,
        standings.get(right)!.first.rank,
      ) || compareKinds(left, right),
  );
  const last = readWritten();
  const written = [...last.keys()].sort(
    (left, right) =>
      compareNumberLists(last.get(left)!, last.get(right)!) ||
      compareKinds(left, right),
  );
  // Only the shapes of an address are counted, and only an alternative asks.
  const hasSeveralShapes = authored.some((node) => {
    const { role, admissionOnly } = contributions[node].input;
    return (
      role === DECLARATION_ROLE_DECLARATION &&
      !admissionOnly &&
      standings.get(node)!.isSeveral
    );
  });
  const within = new Map(
    authored.flatMap((node) => {
      const { input } = contributions[node];
      return input.within && input.within.length > 1
        ? [[input, readWithin(node)] as const]
        : [];
    }),
  );
  const places = [...within].flatMap(([input, open]) =>
    input.within!.map((each) => (open.includes(each) ? 1 : 0)),
  );
  // Inside an open alternative the type of a piece narrows that one, so for the field the piece counts from its first way outside.
  const isMixed = [...within.values()].some(
    (open) => open.length > 1 && open.includes(undefined),
  );
  const outside = isMixed ? readOutside() : undefined;
  const readRank = (node: number): readonly number[] =>
    outside?.get(node)?.rank ?? standings.get(node)!.first.rank;
  const types = outside
    ? authored
        .slice()
        .sort(
          (left, right) =>
            compareNumberLists(readRank(left), readRank(right)) ||
            compareKinds(left, right),
        )
    : undefined;
  return {
    key: [authored, settings, written, [hasSeveralShapes ? 1 : 0], places, types ?? [], [...later]]
      .map((nodes) => nodes.join(KEY_JOIN_SEPARATOR))
      .join(PART_SEPARATOR),
    contributions: authored.map((index) => contributions[index]),
    settings: settings.map((index) => contributions[index].input),
    written: written.map((index) => contributions[index].input),
    ...(hasSeveralShapes && { hasSeveralShapes }),
    ...(later.size > 0 && { later: new Set([...later].map((index) => contributions[index])) }),
    ...(within.size > 0 && { within }),
    ...(types && { types: types.map((index) => contributions[index].input) }),
  };
}
