import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { WalkGraph } from '../../../../../../foundations/utils/walks/types/walkGraph';
import { walkAuthored } from '../../../../../../foundations/utils/walks/walkAuthored';
import { walkSettings } from '../../../../../../foundations/utils/walks/walkSettings';
import type {
  AppliedContributions,
  SelectionPlan,
} from '../../../graph/types/selection';
import { type StandingReader, placeStanding } from './placeStanding';

/** Every way to a contribution is written out, so none is reached from another one. */
const WRITTEN_OUT: WalkGraph<number> = {
  readTarget: () => undefined,
  readPieces: () => EMPTY_ARRAY,
};

/** Joins the two orders in a key. */
const ORDER_SEPARATOR = ' ';

/**
 * Put the contributions that apply at an address in the order they are written at the place, and in the one in which their
 * settings replace each other.
 * @param plan - The contributions of the address, and where each one stands.
 * @param applied - The positions of those that apply, increasing.
 * @param read - Reads where a root declaration of the template stands at the place.
 */
export function orderApplied(
  { contributions }: Pick<SelectionPlan, 'contributions'>,
  { standings, order }: NonNullable<SelectionPlan['placeOrder']>,
  applied: readonly number[],
  read: StandingReader,
): AppliedContributions {
  const arrivals = applied.map((node) => {
    const { rank, depths } = placeStanding(standings[node], order, read);
    return { node, rank, hops: depths };
  });
  const written = walkAuthored(arrivals, WRITTEN_OUT, false);
  const authored = [...written.keys()];
  // Of two that nothing else tells apart the one written later gives its settings, and the first arrival counts there.
  const settings = [
    ...walkSettings([...written.values()].reverse(), WRITTEN_OUT).keys(),
  ];
  return {
    key:
      authored.join(KEY_JOIN_SEPARATOR) +
      ORDER_SEPARATOR +
      settings.join(KEY_JOIN_SEPARATOR),
    contributions: authored.map((index) => contributions[index]),
    settings: settings.map((index) => contributions[index].input),
  };
}
