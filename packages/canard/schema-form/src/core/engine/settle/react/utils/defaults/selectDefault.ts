import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { SelectDefault } from '../../../types/reactions';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { buildDefaultWaits } from './buildDefaultWaits';
import { chooseReadyDefault } from './chooseReadyDefault';
import { isDefaultPending } from './isDefaultPending';

/**
 * Return the next effective fill and its mark and charge identity.
 * @param view - Complete solved observation supplying fillable places.
 * @param baseline - Last commit at operation entry.
 * @param defaultMarks - Lifetimes already filled in the operation.
 * @param load - Scope where even established lifetimes are initialized.
 * @returns One fill, or undefined if no default would change the solution.
 */
export const selectDefault: SelectDefault = (
  view,
  baseline,
  defaultMarks,
  load,
) => {
  const proposals = view.defaultPlaces.filter((place) =>
    isDefaultPending(
      { path: place.path, instance: place.rule.instance },
      baseline,
      defaultMarks,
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
                    isDefaultPending(place, baseline, defaultMarks, load),
                )
                .map(({ slot, path }) => [slot, path] as const),
              ...proposals.map(({ slot, path }) => [slot, path] as const),
            ]),
            view.defaultDependencies,
          ),
        );
  if (!place) return undefined;
  const value = place.isValueCopied
    ? place.value
    : copyCallerInput(place.value);
  if (value === undefined)
    throw new TypeError('Expected a defined default value');
  return {
    target: { path: place.path },
    value,
    mode: 'fill',
    origin: {
      kind: 'default',
      slot: place.slot,
      rule: place.rule,
      ...(place.initial !== undefined && { initial: place.initial }),
      ...(place.recursiveInputRefusal && {
        recursiveInputRefusal: place.recursiveInputRefusal,
      }),
    },
  };
};
