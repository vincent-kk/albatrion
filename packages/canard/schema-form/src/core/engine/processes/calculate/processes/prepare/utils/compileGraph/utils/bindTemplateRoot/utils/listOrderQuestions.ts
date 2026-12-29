import type { Relation } from '../../../../../../../structures/graph/types/relation';
import type {
  OrderQuestion,
  PlaceQuestion,
  RootSite,
} from '../../../../../types/templatePlace';
import { createConditionReader } from './listOrderQuestions/createConditionReader';
import type { RootSites } from './listRootSites';

/**
 * Ask how every two root declarations stand to each other, where conditions can change it: one question for each relation but
 * the last. Two beside each other come last, because they stand so while the later ways are closed.
 * @param sites - The root declarations.
 * @param sitePairs - How those can stand to each other that do not simply stand in this order.
 * @param questions - What the template asks its place; gains the questions.
 * @returns The pairs that do not simply stand in the order of the list.
 */
export function listOrderQuestions(
  sites: readonly RootSite[],
  sitePairs: RootSites['pairs'],
  questions: PlaceQuestion[],
): OrderQuestion[] {
  const pairs: OrderQuestion[] = [];
  const readConditions = createConditionReader();
  for (const { left, right, relations: possible } of sitePairs) {
    const relations = possible.slice().sort(compareRelations);
    if (relations.length === 1 && isBefore(relations[0])) continue;
    const conditionLists = readConditions(sites[left].ways, sites[right].ways);
    const orderedWays = [left, right].flatMap((index) =>
      sites[index].ways.map(({ standing }) => ({
        standing,
        isLeft: index === left,
        ...(sites[index].standsFirst && { standsFirst: true as const }),
      })),
    );
    const ask = (relation: Relation): number =>
      questions.push({
        conditionLists,
        order: { ways: orderedWays, relation },
      }) - 1;
    pairs.push({
      left,
      right,
      relations: relations.map((relation, at) => ({
        relation,
        ...(at < relations.length - 1 && { question: ask(relation) }),
      })),
    });
  }
  return pairs;
}

/** Tell the relation of two that stand in the order of the list. */
const isBefore = ({ authoredOrder, settingOrder }: Relation): boolean =>
  authoredOrder < 0 && settingOrder < 0;

/** Order relations by their numbers alone, so that every place lists them alike. */
const compareRelations = (left: Relation, right: Relation): number =>
  Math.abs(right.authoredOrder) + Math.abs(right.settingOrder) - Math.abs(left.authoredOrder) - Math.abs(left.settingOrder) ||
  left.authoredOrder - right.authoredOrder ||
  left.settingOrder - right.settingOrder ||
  left.referenceOrder - right.referenceOrder ||
  left.besideOrder - right.besideOrder;
