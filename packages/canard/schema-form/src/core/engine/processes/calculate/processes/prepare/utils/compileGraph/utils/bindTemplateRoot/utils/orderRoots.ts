import { shortenStandings } from '../../../../../../../../../foundations/utils/ranks/shortenStandings';
import type { PlacedStanding } from '../../../../../../../structures/graph/types/relation';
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
  const compiled: PlacedStanding[] = [];
  ranges.forEach(({ start, firstChangingIndex, end }, group) => {
    const members = sites.slice(start, end);
    const roots = members.map(({ standing: { root } }) => root);
    // The template compares those of a group with each other alone, so they need not tell what lies around all of them.
    const [first, last] = (['first', 'last'] as const).map((way) =>
      shortenStandings(members.map(({ compiledStanding }) => compiledStanding[way])),
    );
    members.forEach(({ compiledStanding }, at) =>
      compiled.push({ ...compiledStanding, first: first[at], last: last[at] }),
    );
    for (let index = start; index < end; index++) {
      const { standing, isCounted } = sites[index];
      groups[index] = group;
      isFixed[index] = index < firstChangingIndex;
      if (firstChangingIndex < end || isCounted)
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
    compiledStandings: compiled,
    questions: asked,
  };
}
