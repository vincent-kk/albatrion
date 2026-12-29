import type {
  OrderQuestion,
  PlaceQuestion,
  RootSite,
} from '../../../../../types/templatePlace';
import type { RootSites } from './listRootSites';

/**
 * Ask for every two root declarations without a fixed order whether the first one comes last.
 * @param sites - The root declarations.
 * @param isTied - Tells two without a fixed order.
 * @param questions - What the template asks its place; gains one question for each pair.
 */
export function listOrderQuestions(
  sites: readonly RootSite[],
  isTied: RootSites['isTied'],
  questions: PlaceQuestion[],
): OrderQuestion[] {
  const pairs: OrderQuestion[] = [];
  sites.forEach((left, index) =>
    sites.slice(index + 1).forEach((right, offset) => {
      if (!isTied(left, right)) return;
      const ways = [left, right].flatMap((site) =>
        site.ways.map((way) => ({ ...way, standsFirst: site.standsFirst })),
      );
      const question = questions.push({
        conditionLists: ways.map(({ conditions }) => conditions),
        order: ways.map(({ root, position, standsFirst }, at) => ({
          root,
          position,
          isLeft: at < left.ways.length,
          ...(standsFirst && { standsFirst }),
        })),
      });
      pairs.push({
        left: index,
        right: index + 1 + offset,
        question: question - 1,
      });
    }),
  );
  return pairs;
}
