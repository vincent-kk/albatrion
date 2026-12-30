import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { keepMemo, readMemo } from '../../../../../../../../foundations/utils/cache/inputMemo';
import { isShape } from '../../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { KIND_BITS, K_EVERY } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { isFixedConjunction } from './isFixedConjunction';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readAddressKinds } from './readAddressKinds';
import { readEmptyStart } from '../readEmptyStart';
import { readStaticFlags } from '../readStaticFlags';
import { readSupplierFacts } from '../../../../../../structures/contract/utils/declarations/readSupplierFacts';
import { selectFacets } from '../selectFacets';
import { readActiveBranches } from '../../../../../../structures/state/utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';

/**
 * Give the facts determined by the selected contributions, one object for a selection that was used lately.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and latest results. Where no selected one has kinds, the field has those of the
 *   candidate that carries the first of them; without any, those of the first candidate.
 * @param applied - The selected contributions in their orders.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'isBranchOnly'>, { key, contributions: selected, settings, written, hasSeveralShapes, within, types }: AppliedContributions): SelectedFacts {
  const cached = readMemo(plan.facts, key);
  if (cached) return cached;
  const only = plan.candidates.length === 1 ? plan.candidates[0] : undefined;
  // The place of a template can put the contributions, or their settings, in another order.
  const selections =
    !settings &&
    only?.contributions.length === selected.length &&
    selected.every(({ input }, index) => input === only.contributions[index])
      ? only.contributions
      : Object.freeze(selected.map(({ input }) => input));
  const facets = selectFacets(selections, hasSeveralShapes);
  const leading = plan.candidates.find((candidate) => selected.some(({ input, edge }) => edge === candidate && input.role === DECLARATION_ROLE_DECLARATION));
  const declares = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  // A tag that branches alone declare, none of which applies.
  const isUnchosenTag = !declares && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const edge = leading ?? plan.candidates[0];
  const staticKinds = isUnchosenTag ? readAddressKinds(plan.candidates) : edge.shape.kinds;
  const { kinds, isStated, conflict, sources, nodeKinds, typed, stated } = types
    ? solveSelectedKinds(types, selectFacets(types, hasSeveralShapes), staticKinds, within)
    : solveSelectedKinds(selections, facets, staticKinds, within);
  const type = readSelectedType(
    isFixedConjunction(plan.candidates) ? kinds : nodeKinds,
  );
  const field = leading ? plan.twins.find((id) => graph.ntype[id] === type) ?? -1 : -1;
  const typedEdge = selected.find(({ input }) => input === typed)?.edge;
  const facts: SelectedFacts = Object.freeze({
    key, field, edge, typedEdge: edge === typedEdge ? undefined : typedEdge, selections, ...(settings && { settings: Object.freeze(settings) }), ...(written && { written: Object.freeze(written) }), ...(hasSeveralShapes && { hasSeveralShapes }), ...(within && { typed: stated ?? null }), kinds, hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    // Without a stated type nothing restricts the value.
    accept: conflict ? 0 : isStated || !(isUnchosenTag || declares) ? foldKinds(kinds) : K_EVERY,
    emptyStart: readEmptyStart(sources),
    flags: readStaticFlags(facets),
    ...readSelectedRules(selected, new Set<ContributionInput>(facets), settings),
  });
  keepMemo(plan.facts, key, facts);
  return facts;
}

/** Fold kinds into a bit set of the `K_*` constants. */
const foldKinds = (kinds: SelectedFacts['kinds']): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);
