import type { VerdictPlace } from '../../../../../structures/record';

/**
 * Tell whether a place is one of some places or lies below one.
 * @param place - The place; undefined above the form.
 * @param places - The places.
 */
export const isWithinPlaces = (
  place: VerdictPlace | undefined,
  places: ReadonlySet<VerdictPlace>,
): boolean =>
  place !== undefined &&
  (places.has(place) || isWithinPlaces(place.parent, places));
