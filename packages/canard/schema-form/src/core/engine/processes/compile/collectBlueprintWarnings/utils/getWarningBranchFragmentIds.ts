import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { Blueprint } from '../../../../structures/blueprint';
import { endsWithBranchIndex } from './endsWithBranchIndex';
import { collectNullOnly } from './getWarningBranchFragmentIds/collectNullOnly';

/** Direct branch syntax determines which warning eligibility follows a reference overlay. */
const UNION_KEYWORDS = [SCHEMA_KEYWORD_ONE_OF, SCHEMA_KEYWORD_ANY_OF];
/** Conjunctive branches carry unsupported-keyword warnings. */
const ALL_OF_KEYWORDS = [SCHEMA_KEYWORD_ALL_OF];

/**
 * Index warning scopes in one fragment traversal without crossing into child hosts.
 * @param blueprint - Finite graph whose reference overlays retain their parent's order.
 * @returns Separate union and allOf fragment identities, including their reference chains, and those of the union branches
 * that take null alone with every piece they hold.
 */
export const getWarningBranchFragmentIds = (blueprint: Blueprint) => {
  const union = new Set<number>();
  const allOf = new Set<number>();
  for (const fragment of blueprint.fragments) {
    const ids = endsWithBranchIndex(fragment.schemaPath, ALL_OF_KEYWORDS)
      ? allOf
      : endsWithBranchIndex(fragment.schemaPath, UNION_KEYWORDS)
        ? union
        : undefined;
    if (!ids) continue;
    let current = fragment;
    while (!ids.has(current.id)) {
      ids.add(current.id);
      if (
        typeof current.schema !== 'object' ||
        current.schema === null ||
        typeof current.schema.$ref !== 'string'
      )
        break;
      const next = blueprint.fragments[current.children[0]];
      // A shared definition ranks by its first way, so the way itself tells that the reference leads there.
      if (!next?.ways.some((way) => way.isTarget && way.holderId === current.id))
        break;
      current = next;
    }
  }
  return { union, allOf, nullOnly: collectNullOnly(blueprint, union) };
};
