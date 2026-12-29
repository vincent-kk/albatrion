import type { RootSite, RootWay } from '../../../../../types/templatePlace';

/** Read the way at which a declaration stands where the template is compiled, before a place decides which ones apply. */
export const readCompiledStand = ({
  stands,
  standsFirst,
}: Pick<RootSite, 'stands' | 'standsFirst'>): RootWay =>
  standsFirst ? stands[0] : stands.at(-1)!;
