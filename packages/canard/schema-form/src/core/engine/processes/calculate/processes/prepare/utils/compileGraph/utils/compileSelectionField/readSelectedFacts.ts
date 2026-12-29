import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { isShape } from '../../../../../../../../structures/blueprint';
import { KIND_BITS, K_EVERY } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { SelectedFacts, SelectionContribution, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { isFixedConjunction } from './isFixedConjunction';
import { listTypeSources } from './listTypeSources';
import { readAddressKinds } from './readAddressKinds';
import { readEmptyStart } from '../readEmptyStart';
import { readStaticFlags } from '../readStaticFlags';
import { readSupplierFacts } from '../readSupplierFacts';
import { selectFacets } from '../selectFacets';
import { solveKinds } from '../solveKinds';
import { readActiveBranches } from '../../../../../../structures/state/utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';

/**
 * Intern the facts determined by the selected contributions.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and interned results.
 * @param key - The selected contribution coordinates, in order.
 * @param selected - The contributions at those coordinates.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'kinds' | 'isBranchOnly'>, key: string, selected: readonly SelectionContribution[]): SelectedFacts {
  const cached = plan.facts.get(key);
  if (cached) return cached;
  const only = plan.candidates.length === 1 ? plan.candidates[0] : undefined;
  // The place of a template can put the contributions in another order.
  const selections =
    only?.contributions.length === selected.length &&
    selected.every(({ input }, index) => input === only.contributions[index])
      ? only.contributions
      : Object.freeze(selected.map(({ input }) => input));
  const facets = selectFacets(selections);
  const leading = plan.candidates.find((candidate) => selected.some(({ input, edge }) => edge === candidate && input.role === DECLARATION_ROLE_DECLARATION));
  const typeSources = listTypeSources(selections, facets);
  const typed = typeSources.find((source) => source.kinds !== undefined);
  // Declared in branches of a discriminator alone, none of which applies: nothing restricts the value.
  const declares = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  const isUnrestricted = !declares && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const staticKinds = isUnrestricted ? readAddressKinds(plan.candidates) : plan.kinds;
  const { kinds, conflict } = solveKinds(typeSources, staticKinds);
  const type = readSelectedType(
    isFixedConjunction(plan.candidates) ? kinds : typed?.kinds?.names ?? staticKinds,
  );
  const field = leading ? plan.twins.find((id) => graph.ntype[id] === type) ?? -1 : -1;
  const edge = leading ?? plan.candidates[0];
  const typedEdge = selected.find(({ input }) => input === typed)?.edge;
  const facts: SelectedFacts = Object.freeze({
    field, edge, typedEdge: edge === typedEdge ? undefined : typedEdge, selections, kinds, hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept: readAcceptedKinds(kinds, isUnrestricted, conflict !== undefined),
    emptyStart: readEmptyStart(facets),
    flags: readStaticFlags(facets),
    ...readSelectedRules(selected, new Set<ContributionInput>(facets)),
  });
  plan.facts.set(key, facts);
  return facts;
}

/** Read the kinds of a value the address takes. Declarations without a type in common take none. */
function readAcceptedKinds(kinds: SelectedFacts['kinds'], isUnrestricted: boolean, isConflict: boolean): number {
  if (isConflict) return 0;
  return isUnrestricted ? K_EVERY : kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);
}
