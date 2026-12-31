import { keepMemo, readMemo } from '../../../../../../../../foundations/utils/cache/inputMemo';
import { isShape } from '../../../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { KIND_BITS, K_EVERY } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { findLeadingCandidate } from './findLeadingCandidate';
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
import { findDecider } from './readSelectedFacts/findDecider';
import { findStandingNode } from './readSelectedFacts/findStandingNode';
import { layOutByValue } from './readSelectedFacts/layOutByValue';

/**
 * Give the facts determined by the selected contributions, one object for a selection that was used lately.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and latest results. Where no selected one has kinds, the field has those of the
 *   candidate that carries the first of them; without any, those of the first candidate.
 * @param applied - The selected contributions in their orders.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'isBranchOnly'>, { key, contributions: selected, settings, written, hasSeveralShapes, later, within, types }: AppliedContributions): SelectedFacts {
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
  const leading = findLeadingCandidate(plan.candidates, selected, types ?? selections);
  const declares = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  // A tag that branches alone declare, none of which applies.
  const isUnchosenTag = !declares && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const leads = leading ?? plan.candidates[0];
  const staticKinds = isUnchosenTag ? readAddressKinds(plan.candidates) : leads.shape.kinds;
  const { kinds, isStated, conflict, sources, nodeKinds, typed, stated } = types
    ? solveSelectedKinds(types, selectFacets(types, hasSeveralShapes), staticKinds, within)
    : solveSelectedKinds(selections, facets, staticKinds, within);
  const deciding = isFixedConjunction(plan.candidates) ? kinds : nodeKinds;
  // Without a stated type nothing restricts the value.
  const accept = conflict ? 0 : isStated || !(isUnchosenTag || declares) ? foldKinds(kinds) : K_EVERY;
  const findField = (names: readonly Kind[]) => {
    const type = readSelectedType(names);
    return plan.twins.find((id) => graph.ntype[id] === type) ?? -1;
  };
  // Types that share nothing are reported, and the node stays that of the first one. A type that something always hides has no node.
  const isKept = conflict && typed?.kinds?.explicit;
  const decided = findField(deciding);
  const standing =
    decided < 0
      ? { edge: leads, kinds: leads.shape.kinds }
      : isKept ? undefined : findStandingNode(deciding, accept, leads, selected);
  const edge = standing?.edge ?? leads;
  const field = !leading ? -1 : standing ? findField(standing.kinds) : decided;
  const decider = standing ? findDecider(selections, typed, standing.kinds, edge) : typed;
  const rowEdge = decider !== typed ? edge : typed && findRowEdge(selected, typed, edge, later);
  const facts = layOutByValue(graph, plan.twins, plan.candidates, {
    key, field, edge, typedEdge: rowEdge, selections, ...(settings && { settings: Object.freeze(settings) }), ...(written && { written: Object.freeze(written) }), ...(hasSeveralShapes && { hasSeveralShapes }), ...(decider !== typed ? { typed: decider ?? null } : within && { typed: stated ?? null }), kinds, hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept,
    emptyStart: readEmptyStart(sources),
    flags: readStaticFlags(facets),
    ...readSelectedRules(selected, new Set<ContributionInput>(facets), settings),
  }, typed);
  keepMemo(plan.facts, key, facts);
  return facts;
}

/**
 * Find the candidate whose node gives the row of the declaration that decides it, where the first candidate that holds it is not the
 * one. The leading one goes first among those with the first open way to it: written out, each way has a declaration of its own.
 */
function findRowEdge(
  selected: AppliedContributions['contributions'],
  typed: ContributionInput,
  leading: EdgeInput,
  later?: AppliedContributions['later'],
): EdgeInput | undefined {
  const copies = selected.filter(({ input }) => input.id === typed.id && input.kinds);
  const own = copies.filter((copy) => !later?.has(copy));
  const { edge } = own.find((copy) => copy.edge === leading) ?? own[0] ?? copies[0] ?? {};
  return edge === copies[0]?.edge ? undefined : edge;
}

/** Fold kinds into a bit set of the `K_*` constants. */
const foldKinds = (kinds: SelectedFacts['kinds']): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);
