import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { isShape } from '../../../../../../../../structures/blueprint';
import { KIND_BITS, K_EVERY, K_NULL } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { isFixedConjunction } from './isFixedConjunction';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readAddressKinds } from './readAddressKinds';
import { readEmptyStart } from '../readEmptyStart';
import { readStaticFlags } from '../readStaticFlags';
import { readSupplierFacts } from '../readSupplierFacts';
import { selectFacets } from '../selectFacets';
import { readActiveBranches } from '../../../../../../structures/state/utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';

/**
 * Intern the facts determined by the selected contributions.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and interned results.
 * @param applied - The selected contributions in their orders.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'kinds' | 'isBranchOnly'>, { key, contributions: selected, settings }: AppliedContributions): SelectedFacts {
  const cached = plan.facts.get(key);
  if (cached) return cached;
  const only = plan.candidates.length === 1 ? plan.candidates[0] : undefined;
  // The place of a template can put the contributions, or their settings, in another order.
  const selections =
    !settings &&
    only?.contributions.length === selected.length &&
    selected.every(({ input }, index) => input === only.contributions[index])
      ? only.contributions
      : Object.freeze(selected.map(({ input }) => input));
  const facets = selectFacets(selections);
  const leading = plan.candidates.find((candidate) => selected.some(({ input, edge }) => edge === candidate && input.role === DECLARATION_ROLE_DECLARATION));
  const declares = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  // A tag that branches alone declare, none of which applies.
  const isUnchosenTag = !declares && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const staticKinds = isUnchosenTag ? readAddressKinds(plan.candidates) : plan.kinds;
  const { kinds, conflict, sources, nodeKinds, typed } = solveSelectedKinds(selections, facets, staticKinds);
  const type = readSelectedType(
    isFixedConjunction(plan.candidates) ? kinds : nodeKinds,
  );
  const field = leading ? plan.twins.find((id) => graph.ntype[id] === type) ?? -1 : -1;
  // No type applies, so nothing restricts the value.
  const isUnrestricted =
    isUnchosenTag || (declares && sources.every(({ kinds: own, forbidding }) => !own && !forbidding));
  const edge = leading ?? plan.candidates[0];
  const typedEdge = selected.find(({ input }) => input === typed)?.edge;
  const facts: SelectedFacts = Object.freeze({
    field, edge, typedEdge: edge === typedEdge ? undefined : typedEdge, selections, ...(settings && { settings: Object.freeze(settings) }), kinds, hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept: conflict ? 0 : isUnrestricted ? readShownKinds(graph.kind[field], kinds) : foldKinds(kinds),
    emptyStart: readEmptyStart(sources),
    flags: readStaticFlags(facets),
    ...readSelectedRules(selected, new Set<ContributionInput>(facets), settings),
  });
  plan.facts.set(key, facts);
  return facts;
}

/**
 * Read what a field shows when nothing restricts it. A leaf shows any value whole. An object or a list shows no other value
 * whole than null until one address can hold a container and another value.
 */
const readShownKinds = (kind: number | undefined, kinds: SelectedFacts['kinds']): number =>
  kind === OBJECT || kind === ARRAY ? foldKinds(kinds) | K_NULL : K_EVERY;

const foldKinds = (kinds: SelectedFacts['kinds']): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);
