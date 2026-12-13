import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/constants/declaration';

import { KIND_BITS } from '../../../../../../utils/kinds/kindBits';
import type { ContributionInput } from '../../../../../../types/engineContract/formInput';
import type { Graph } from '../../../../../types/graph';
import type { SelectedFacts, SelectionContribution, SelectionPlan } from '../../../../../types/selection';
import { readStaticFlags } from '../readStaticFlags';
import { selectFacets } from '../selectFacets';
import { solveKinds } from '../solveKinds';
import { readActiveBranches } from '../../../../../utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../utils/selections/readSelectedRules';
import { readSelectedType } from '../../../../../utils/selections/readSelectedType';

/**
 * Intern the facts determined by the selected contributions (MODEL 110, 112, 114, 116).
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and interned results.
 * @param key - The selected contribution coordinates, in order.
 * @param selected - The contributions at those coordinates.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'kinds'>, key: string, selected: readonly SelectionContribution[]): SelectedFacts {
  const cached = plan.facts.get(key);
  if (cached) return cached;
  const only = plan.candidates.length === 1 ? plan.candidates[0] : undefined;
  const selections = only?.contributions.length === selected.length ? only.contributions : Object.freeze(selected.map(({ input }) => input));
  const facets = selectFacets(selections);
  const leading = plan.candidates.find((candidate) => selected.some(({ input, edge }) => edge === candidate && input.role === DECLARATION_ROLE_DECLARATION));
  const typed = facets.find((facet) => facet.kinds !== undefined);
  const type = readSelectedType(typed?.kinds?.names ?? plan.kinds);
  const field = leading ? plan.twins.find((id) => graph.ntype[id] === type) ?? -1 : -1;
  const edge = leading ?? plan.candidates[0];
  const typedEdge = selected.find(({ input }) => input === typed)?.edge;
  const { kinds, conflict } = solveKinds(facets, plan.kinds);
  const facts: SelectedFacts = Object.freeze({
    field, edge, typedEdge: edge === typedEdge ? undefined : typedEdge, selections, kinds, hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept: kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0),
    flags: readStaticFlags(facets),
    ...readSelectedRules(selected, new Set<ContributionInput>(facets)),
  });
  plan.facts.set(key, facts);
  return facts;
}
