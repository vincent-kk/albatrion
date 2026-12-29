import type { PlacedStanding } from '../../../../../../../structures/graph/types/relation';
import type {
  RootSite,
  TemplateOrder,
} from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import type { RootSites } from './listRootSites';
import { readRankedWay } from './readRankedWay';

/**
 * Tell how the root declarations of a template stand to each other, and ask the place where each one stands that belongs to a
 * group whose order conditions can change. That is one question for each declaration, however many they are compared with.
 * @param rootSites - The declarations and their groups.
 * @param questions - What the template asks its place; gains the questions.
 * @param above - The order of the root declarations of the enclosing template.
 */
export function orderRoots(
  { sites, groups: ranges }: RootSites,
  { questions }: Questions,
  above: TemplateOrder | undefined,
): TemplateOrder {
  const groups = sites.map(() => -1);
  const isFixed = sites.map(() => true);
  const asked = new Map<number, number>();
  ranges.forEach(({ start, changing, end, roots }, group) => {
    const isAsked = changing < end;
    for (let index = start; index < end; index++) {
      const { stands, standsFirst } = sites[index];
      groups[index] = group;
      isFixed[index] = index < changing;
      if (isAsked)
        asked.set(
          index,
          questions.push({
            conditionLists: stands.map(({ conditions }) => conditions),
            standing: {
              ways: stands.map(({ standing }) => ({
                standing,
                ...(standsFirst && { standsFirst }),
              })),
              roots,
            },
          }) - 1,
        );
    }
  });
  const compile = (site: RootSite): PlacedStanding => {
    const { standing } = readRankedWay(site);
    const { root } = standing;
    return {
      ...standing,
      group: above?.groups[root] ?? -1,
      ...(above?.compiled[root] && { above: above.compiled[root] }),
    };
  };
  return { groups, isFixed, compiled: sites.map(compile), questions: asked };
}
