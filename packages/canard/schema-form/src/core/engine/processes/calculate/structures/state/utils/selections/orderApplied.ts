import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  AppliedContributions,
  SelectionPlan,
} from '../../../graph/types/selection';
import { compareWays } from './compareWays';
import { type StandingReader, relateStandings } from './relateStandings';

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
  const authored = applied.slice().sort((left, right) => {
    const [one, other] = [standings[left], standings[right]];
    const { authoredOrder, besideOrder, referenceOrder } = relateStandings(
      one,
      other,
      order,
      read,
    );
    // A target comes after its reference. Below one root declaration the list has them as they were collected.
    const isTargetLater = one.root === other.root ? 0 : 0 - referenceOrder;
    return authoredOrder || besideOrder || isTargetLater || left - right;
  });
  const settings = applied
    .slice()
    .sort((left, right) =>
      compareWays(standings[left], standings[right], order, read),
    );
  return {
    key:
      authored.join(KEY_JOIN_SEPARATOR) +
      ORDER_SEPARATOR +
      settings.join(KEY_JOIN_SEPARATOR),
    contributions: authored.map((index) => contributions[index]),
    settings: settings.map((index) => contributions[index].input),
  };
}
