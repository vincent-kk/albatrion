import type { RootSite, RootWay } from '../../../../../types/templatePlace';

/**
 * Read the way whose contributions stand for a declaration in the template: the last one, behind every reference that only
 * refers to it, or the first one for the declaration that stands at its first way. Where it stands at the place the template was
 * compiled for is another question (`readCompiledStand`).
 */
export const readRankedWay = ({
  ways,
  standsFirst,
}: Pick<RootSite, 'ways' | 'standsFirst'>): RootWay =>
  standsFirst ? ways[0] : ways.at(-1)!;
