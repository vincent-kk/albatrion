import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Relation } from '../../../../../../../structures/graph/types/relation';
import { listRelations } from '../../../../../../../structures/graph/utils/relations/listRelations';
import { relateBelow } from '../../../../../../../structures/graph/utils/relations/relateBelow';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../types/templatePlace';
import { comesBehind } from './createSiteComparer/comesBehind';
import { excludesWay } from './createSiteComparer/excludesWay';
import { listPassingWays } from './createSiteComparer/listPassingWays';

/** A way at which a declaration can stand. */
interface Stand {
  readonly way: RootWay;
  /** The ways that count instead of it while they are open too. */
  readonly passing: readonly RootWay[];
}

/** One way two declarations can stand to each other, with a number for its four signs. */
interface NumberedRelation {
  readonly number: number;
  readonly relation: Relation;
}

/** Annotates the lazily created maps by way; an argument-less `new Map()` would be `Map<any, any>`. */
type RelationsByWay = Map<RootWay, readonly NumberedRelation[]>;

/** Compares the root declarations of a template. */
export interface SiteComparer {
  /**
   * Tell whether the first of two declarations comes before the second one in both orders, whichever of their ways count. This
   * passes on from one pair to the next: what comes before the first one comes before the second one as well.
   */
  readonly isBefore: (left: RootSite, right: RootSite) => boolean;
  /**
   * List how the first of two declarations can stand to the second one at a place where both apply: as each two of their ways
   * do that can be open together, unless another way is open whenever they are and is the one that counts. Each relation comes
   * once; none where the two never apply together, or where one only refers to another declaration and says nothing an order
   * could change.
   */
  readonly listRelations: (
    left: RootSite,
    right: RootSite,
  ) => readonly Relation[];
}

/**
 * Create what compares the root declarations of a template. What a way alone or two ways tell is found once: a declaration and
 * the second one that stands for it (`repeatSite`) have the same ways.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export function createSiteComparer(
  above: readonly OrderQuestion[],
): SiteComparer {
  const standsBySite = new Map<RootSite, readonly Stand[]>();
  const listStands = (site: RootSite): readonly Stand[] => {
    const known = standsBySite.get(site);
    if (known) return known;
    const { ways, standsFirst } = site;
    // One behind all others is never the first of two.
    const isStand = (way: RootWay) =>
      !standsFirst ||
      ways.some((other) => other !== way && !comesBehind(way, other, above));
    const stands = ways
      .filter(isStand)
      .map((way) => ({ way, passing: listPassingWays(site, way, above) }));
    standsBySite.set(site, stands);
    return stands;
  };
  const relateWays = (one: RootWay, other: RootWay): readonly Relation[] =>
    listRelations(above, one.standing.root, other.standing.root).map(
      ({ relation }) => relateBelow(relation, one.standing, other.standing),
    );
  const relationsByWays = new Map<RootWay, RelationsByWay>();
  const relate = (one: RootWay, other: RootWay) => {
    const byOther: RelationsByWay = relationsByWays.get(one) ?? new Map();
    relationsByWays.set(one, byOther);
    const relations =
      byOther.get(other) ?? relateWays(one, other).map(numberRelation);
    byOther.set(other, relations);
    return relations;
  };
  const isBefore = (left: RootSite, right: RootSite) =>
    listStands(left).every((one) =>
      listStands(right).every((other) =>
        relateWays(one.way, other.way).every(comesFirst),
      ),
    );
  const listSiteRelations = (left: RootSite, right: RootSite) => {
    if (left.ways[0].isBare || right.ways[0].isBare) return EMPTY_ARRAY;
    const found = new Map<number, Relation>();
    for (const one of listStands(left))
      for (const other of listStands(right)) {
        // Two that stand for one declaration never do so at the same way.
        if (one.way === other.way) continue;
        const relations = relate(one.way, other.way).filter(
          ({ number }) => !found.has(number),
        );
        // Most ways repeat a relation, and to tell whether two can be in effect together costs more than to compare them.
        if (!relations.length || excludesWay(one.way, other.way)) continue;
        const open = [...one.way.conditionNames, ...other.way.conditionNames];
        const isPassed = ({ passing }: Stand) =>
          passing.some(({ conditionNames }) =>
            conditionNames.every((name) => open.includes(name)),
          );
        if (isPassed(one) || isPassed(other)) continue;
        for (const { number, relation } of relations)
          found.set(number, relation);
      }
    return [...found.values()];
  };
  return { isBefore, listRelations: listSiteRelations };
}

/** Tell the relation of the first of two that stand apart in both orders. */
const comesFirst = ({ authoredOrder, settingOrder }: Relation): boolean =>
  authoredOrder < 0 && settingOrder < 0;

const numberRelation = (relation: Relation): NumberedRelation => ({
  number:
    relation.authoredOrder * 27 +
    relation.settingOrder * 9 +
    relation.referenceOrder * 3 +
    relation.besideOrder,
  relation,
});
