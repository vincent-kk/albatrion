import { keepMemo } from '../../../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../../../foundations/utils/cache/readMemo';
import { isNullOnlyType } from '../../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { isShape } from '../../../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { KIND_BITS, K_CONTAINERS, K_EVERY, K_NULL } from '../../../../../../structures/contract/utils/kinds/kindBits';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { findLeadingCandidate } from './findLeadingCandidate';
import { isEditedWhole } from '../isEditedWhole';
import { isFixedConjunction } from './isFixedConjunction';
import { listNodeKinds } from '../../../../../../structures/contract/utils/kinds/listNodeKinds';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readAddressKinds } from './readAddressKinds';
import { readEmptyStart } from '../readEmptyStart';
import { readStaticFlags } from '../readStaticFlags';
import { readSupplierFacts } from '../../../../../../structures/contract/utils/declarations/readSupplierFacts';
import { selectFacets } from '../selectFacets';
import { readActiveBranches } from '../../../../../../structures/state/utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';
import { findChildlessPlace } from './readSelectedFacts/findChildlessPlace';
import { findDecider } from './readSelectedFacts/findDecider';
import { findStandingNode } from './readSelectedFacts/findStandingNode';
import { layOutByValue } from './readSelectedFacts/layOutByValue';
import { listDeclarations } from './readSelectedFacts/listDeclarations';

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
  const isOwnOrder =
    !settings &&
    only?.contributions.length === selected.length &&
    selected.every(({ input }, index) => input === only.contributions[index]);
  const inputs = isOwnOrder ? only.contributions : selected.map(({ input }) => input);
  const leading = findLeadingCandidate(plan.candidates, selected, types ?? inputs);
  const declares = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  // A tag that branches alone declare, none of which applies.
  const isUnchosenTag = !declares && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const leads = leading ?? plan.candidates[0];
  const staticKinds = isUnchosenTag ? readAddressKinds(plan.candidates) : leads.shape.kinds;
  const typing = types ?? inputs;
  const typingFacets = selectFacets(typing, hasSeveralShapes);
  const hasNullNode = selected.some(({ edge: { shape } }) => isNullOnlyType(shape.kinds));
  const { kinds, isStated, conflict, sources, nodeKinds, typedContribution, statedContribution } =
    solveSelectedKinds(typing, typingFacets, staticKinds, within, hasNullNode);
  // Without a stated type nothing restricts the value.
  const accept = conflict ? 0 : isStated || !(isUnchosenTag || declares) ? foldKinds(kinds) : K_EVERY;
  const findField = (names: readonly Kind[]) => {
    const type = readSelectedType(names);
    return plan.twins.find((id) => graph.ntype[id] === type) ?? -1;
  };
  const hasPlace = (names: readonly Kind[]) => findField(names) >= 0;
  // Types that share nothing are reported, and the node stays that of the first one. One that a type always hides has no node.
  const isKept = conflict && typedContribution?.kinds?.explicit;
  const isHidden = !hasPlace(nodeKinds) && (foldKinds(nodeKinds) & foldKinds(leads.shape.kinds) & ~K_NULL) === 0;
  const keptContribution = isKept && isHidden
    ? typing.find(({ kinds: own }) => own?.explicit && hasPlace(own.names))
    : undefined;
  const decidingContribution = keptContribution ?? typedContribution;
  const deciding = isFixedConjunction(plan.candidates) ? kinds : (keptContribution?.kinds?.names ?? nodeKinds);
  const decided = findField(deciding);
  const places = listNodeKinds(leads.shape.kinds);
  const isChildless = accept !== 0 && (accept & K_CONTAINERS) === 0;
  const standing =
    (!isKept && isChildless && (foldKinds(deciding) & K_CONTAINERS) !== 0
      ? findChildlessPlace(accept, leads, selected, plan.candidates, hasPlace)
      : undefined) ??
    (isKept || (decided < 0 && places.length < 2 && !isChildless)
      ? undefined
      : findStandingNode(deciding, accept, leads, selected)) ??
    (decided < 0
      ? { edge: leads, kinds: places[0] }
      : undefined);
  const edge = standing?.edge ?? leads;
  const field = !leading ? -1 : standing ? findField(standing.kinds) : decided;
  const decider = standing ? findDecider(selected, decidingContribution, standing.kinds, edge) : decidingContribution;
  const isOtherDecider = decider !== decidingContribution;
  const rowEdge = isOtherDecider ? edge : decidingContribution && findRowEdge(selected, decidingContribution, edge, later);
  const selections = isOwnOrder ? only.contributions : listDeclarations(selected, rowEdge);
  const facets = selections === typing ? typingFacets : selectFacets(selections, hasSeveralShapes);
  const rules = readSelectedRules(selected, facets, settings);
  // Null stands for none. The row takes this declaration and looks for no other one, so it has the kind of the node that is chosen here.
  const rowContribution = (isOtherDecider ? decider : (keptContribution ?? statedContribution)) ?? null;
  const facts = layOutByValue(graph, plan, {
    key, field, edge, typedEdge: rowEdge, selections,
    settings: settings && Object.freeze(settings),
    written: written && Object.freeze(written),
    hasSeveralShapes, typedContribution: rowContribution, kinds,
    hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept,
    isEditedWhole: isEditedWhole(deciding, inputs) ? true : undefined,
    emptyStart: readEmptyStart(sources),
    flags: readStaticFlags(facets),
    flagCells: rules.flagCells,
    derived: rules.derived,
    isDerived: rules.isDerived,
    handler: rules.handler,
    watch: rules.watch,
    default: rules.default,
    omitEmpty: rules.omitEmpty,
    omitTrailingEmpty: rules.omitTrailingEmpty,
    requiredNames: rules.requiredNames,
  }, selected, decidingContribution);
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
