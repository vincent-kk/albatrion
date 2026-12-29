import type { RootSite, RootWay } from '../../../../../types/templatePlace';

/** Read the way that gives a declaration its rank where the template is compiled, before a place decides which one applies. */
export const readRankedWay = ({ stands, standsFirst }: RootSite): RootWay =>
  standsFirst ? stands[0] : stands.at(-1)!;
