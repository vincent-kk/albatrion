import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { SelectDefault } from '../../../types/reactions';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { buildDefaultWaits } from './buildDefaultWaits';
import { chooseReadyDefault } from './chooseReadyDefault';
import { isDefaultPending } from './isDefaultPending';

/**
 * Return the next effective fill and its mark and charge identity.
 * @param view - Complete solved observation supplying fillable places.
 * @param baseline - Last commit at operation entry.
 * @param defaultMarks - Slots already filled in the operation.
 * @param installedPositions - Physical array positions existing at operation entry.
 * @param load - Scope where even established lifetimes are initialized.
 * @param inputTemplate - Authored root supplying destination candidates.
 * @returns One fill, or undefined if no default would change the solution.
 */
export const selectDefault: SelectDefault = (
  view,
  baseline,
  defaultMarks,
  installedPositions,
  load,
  inputTemplate,
) => {
  const proposals = view.defaultPlaces.filter((place) =>
    isDefaultPending(
      { ...place, instance: place.rule.instance },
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
  const value = copyCallerInput(place.value, inputTemplate, place.path);
  if (value === undefined || !isModelValue(value, false, true))
    throw new TypeError('Expected a reaction write value');
  return {
    target: { path: place.path },
    value,
    mode: 'fill',
    origin: { kind: 'default', slot: place.slot, rule: place.rule },
  };
};
