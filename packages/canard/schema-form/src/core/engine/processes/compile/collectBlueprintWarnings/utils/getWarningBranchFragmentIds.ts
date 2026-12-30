import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { Blueprint } from '../../../../structures/blueprint';
import { isNullOnlyType } from '../../utils/allowedTypes/isNullOnlyType';
import { readSchemaObject } from '../../utils/analyze/readSchemaObject';
import { endsWithBranchIndex } from './endsWithBranchIndex';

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
      if (!next || next.order.length !== current.order.length) break;
      current = next;
    }
  }
  return { union, allOf, nullOnly: collectNullOnly(blueprint, union) };
};

/**
 * List the union branches whose `type` takes null alone, with their references and pieces, which describe the same field. A
 * definition that also stands outside such a branch makes its fields there, so it is left out.
 */
const collectNullOnly = (
  { fragments }: Blueprint,
  union: ReadonlySet<number>,
): ReadonlySet<number> => {
  const nullOnly = new Set<number>();
  for (const id of union)
    if (isNullOnlyType(readSchemaObject(fragments[id].schema).type))
      nullOnly.add(id);
  if (!nullOnly.size) return nullOnly;
  for (const id of nullOnly)
    for (const child of fragments[id].children)
      if (fragments[child].hostPath === fragments[id].hostPath)
        nullOnly.add(child);
  const elsewhere = new Set<string>();
  for (const { id, schemaPath } of fragments)
    if (!nullOnly.has(id)) elsewhere.add(schemaPath);
  for (const id of nullOnly)
    if (elsewhere.has(fragments[id].schemaPath)) nullOnly.delete(id);
  return nullOnly;
};
