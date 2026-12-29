import type { RootSite } from '../../../../../types/templatePlace';

/**
 * Give a declaration with several ways a second one, which applies while two of the ways do and stands at the first of
 * those that apply. A reader of the first declaration, of the last one or of whether one is the sole one then finds in the
 * template what it finds with every way written out. Two stand for any number, so a definition that refers to itself does
 * not grow with its depth.
 * @param site - A declaration at the root of a template, with every way to it.
 */
export const repeatSite = (
  site: Omit<RootSite, 'stands'>,
): readonly Omit<RootSite, 'stands'>[] => [
  site,
  { address: site.address + ' again', ways: site.ways, standsFirst: true },
];
