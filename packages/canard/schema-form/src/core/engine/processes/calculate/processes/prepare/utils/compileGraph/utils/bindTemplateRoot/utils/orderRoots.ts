import type { PlacedStanding } from '../../../../../../../structures/graph/types/relation';
import type { TemplateOrder } from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import type { RootSites } from './listRootSites';
import { readCompiledStand } from './readCompiledStand';

/**
 * Tell how the root declarations of a template stand to each other, and ask the place where each one stands that belongs to a
 * group whose order conditions can change. That is one question for each declaration, however many they are compared with.
 * @param rootSites - The declarations and their groups.
 * @param questions - What the template asks its place; gains the questions.
 */
export function orderRoots(
  { sites, groups: ranges }: RootSites,
  { questions }: Questions,
): TemplateOrder {
  const groups = sites.map(() => -1);
  const isFixed = sites.map(() => true);
  const compiled = sites.map(
    (site): PlacedStanding => readCompiledStand(site).placed,
  );
  const asked = new Map<number, number>();
  ranges.forEach(({ start, changing, end, roots }, group) => {
    const isAsked = changing < end;
    for (let index = start; index < end; index++) {
      const { stands, standsFirst } = sites[index];
      groups[index] = group;
      isFixed[index] = index < changing;
      // Those that extend one root declaration need not tell where that one stands (`createStandingSelector`).
      if (roots.length === 1) {
        const { rank, depths } = readCompiledStand(sites[index]).standing;
        compiled[index] = { rank, depths };
      }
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
  return { groups, isFixed, compiled, questions: asked };
}
