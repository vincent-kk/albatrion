import type { RootSite } from '../../../../types/templatePlace';
import { readRankedWay } from '../bindTemplateRoot/utils/readRankedWay';

/**
 * Index the references at the root of a template that say nothing beside them by the declaration they lead to in the end.
 * @param sites - The root declarations.
 * @returns The index of that declaration, by the name of the reference at the root (`RootSite.address`).
 */
export function indexReferredRoots(
  sites: readonly RootSite[],
): ReadonlyMap<string, number> {
  const indices = new Map(sites.map(({ address }, index) => [address, index]));
  const findTarget = (index: number): number => {
    const { target } = readRankedWay(sites[index]);
    const next = target === undefined ? undefined : indices.get(target);
    return next === undefined ? index : findTarget(next);
  };
  return new Map(
    sites.flatMap((site, index) =>
      readRankedWay(site).isBare
        ? [[site.address, findTarget(index)] as const]
        : [],
    ),
  );
}
