import type { SelectDefault } from '../../../types/reactions';

/**
 * Return a default from a complete solved observation.
 * @param view - Solved default proposals with the selected value and supplier.
 * @returns A fill whose slot and supplier identify the mark and charge.
 */
export const selectDefault: SelectDefault = (view) => {
  const place = view.defaultPlaces.find(({ isEffective }) => isEffective);
  if (!place) return undefined;
  return {
    target: { path: place.path },
    value: place.value,
    mode: 'fill',
    origin: { kind: 'default', slot: place.slot, rule: place.rule },
  };
};
