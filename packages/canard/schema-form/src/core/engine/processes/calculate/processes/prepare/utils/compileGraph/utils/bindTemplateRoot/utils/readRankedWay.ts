import type { RootSite, RootWay } from '../../../../../types/templatePlace';

/** Read the way that gives a declaration its rank where the template is compiled, before a place decides which one applies. */
export const readRankedWay = ({ ways, standsFirst }: RootSite): RootWay =>
  standsFirst ? ways[0] : ways.at(-1)!;
