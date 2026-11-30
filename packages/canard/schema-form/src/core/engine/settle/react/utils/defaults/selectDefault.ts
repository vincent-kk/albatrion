import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { SelectDefault } from '../../../types/reactions';
import { copyWriteValue } from '../values/copyWriteValue';
import { buildDefaultWaits } from './buildDefaultWaits';
import { chooseReadyDefault } from './chooseReadyDefault';
import { isDefaultPending } from './isDefaultPending';

/**
 * Return the next effective fill and its mark and charge identity.
 * @param view - Complete solved observation supplying fillable places.
 * @param baseline - Last commit at operation entry.
 * @param defaultMarks - Slots already filled in the operation.
 * @param installedPositions - Array slots existing at operation entry.
 * @param load - Scope where even established lifetimes are initialized.
 * @returns One fill, or undefined if no default would change the solution.
 */
export const selectDefault: SelectDefault = (
  view,
  baseline,
  defaultMarks,
  installedPositions,
  load,
) => {
  const proposals = view.defaultPlaces.filter((place) =>
    isDefaultPending(
      { path: place.path, slot: place.slot, instance: place.rule.instance },
      baseline,
      defaultMarks,
      installedPositions,
      load,
    ),
  );
  const candidates = proposals
    .filter(({ isEffective }) => isEffective)
    .map((place) => ({
      ...place,
      rank: view.fields.get(place.rule.instance)?.rank ?? EMPTY_ARRAY,
    }));
  const place =
    candidates.length < 2
      ? candidates[0]
      : chooseReadyDefault(
          candidates,
          buildDefaultWaits(
            new Map([
              ...view.latentDefaultPlaces
                .filter(
                  (place) =>
                    place.isEmpty &&
                    isDefaultPending(
                      place,
                      baseline,
                      defaultMarks,
                      installedPositions,
                      load,
                    ),
                )
                .map(({ slot, path }) => [slot, path] as const),
              ...proposals.map(({ slot, path }) => [slot, path] as const),
            ]),
            view.defaultDependencies,
          ),
        );
  if (!place) return undefined;
  return {
    target: { path: place.path },
    value: copyWriteValue(place.value),
    mode: 'fill',
    origin: { kind: 'default', slot: place.slot, rule: place.rule },
  };
};
