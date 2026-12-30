import type { TemplateOrder } from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import type { RootSites } from './listRootSites';

/**
 * Tell how the root declarations of a template stand to each other, and ask the place where each one stands that belongs to a
 * group whose order conditions can change, or whose open ways count. That is one question for each declaration, however many
 * they are compared with.
 * @param rootSites - The declarations and their groups.
 * @param questions - What the template asks its place; gains the questions.
 */
export function orderRoots(
  { sites, groups: ranges }: RootSites,
  { questions }: Questions,
): TemplateOrder {
  const groups = sites.map(() => -1);
  const isFixed = sites.map(() => true);
  const asked = new Map<number, number>();
  ranges.forEach(({ start, changing, end }, group) => {
    const roots = sites
      .slice(start, end)
      .map(({ standing: { root } }) => root);
    for (let index = start; index < end; index++) {
      const { standing, isCounted } = sites[index];
      groups[index] = group;
      isFixed[index] = index < changing;
      if (changing < end || isCounted)
        asked.set(
          index,
          questions.push({
            conditionLists: [],
            standing: { standing, roots },
          }) - 1,
        );
    }
  });
  return {
    groups,
    isFixed,
    isCounted: sites.map(({ isCounted }) => isCounted),
    compiled: sites.map(({ placed }) => placed),
    questions: asked,
  };
}
