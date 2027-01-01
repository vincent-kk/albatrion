import { isNullOnlyType } from '../../../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { isShape } from '../../../../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../../../../../../../structures/contract/utils/declarations/readSupplierFacts';
import { K_ARRAY, K_EVERY, K_NULL, K_OBJECT } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { ARRAY, OBJECT } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import { readSelectedType } from '../../../../../../../structures/state/utils/selections/readSelectedType';
import { isEditedWhole } from '../../isEditedWhole';
import { selectFacets } from '../../selectFacets';
import { solveSelectedKinds } from '../../solveSelectedKinds';
import { findLeadingCandidate } from '../findLeadingCandidate';
import { isFixedConjunction } from '../isFixedConjunction';
import { readAddressKinds } from '../readAddressKinds';
import { dropLosingTypes } from './dropLosingTypes';
import { findDecider } from './findDecider';
import { findPlace } from './findPlace';
import { findRowEdge } from './findRowEdge';
import { foldKinds } from './foldKinds';
import { listLosingTypes } from './listLosingTypes';

/** The node that shows a field, and what chose it. */
export interface PlacedSelection {
  /** The graph occurrence of the node, or -1 where no declaration admits the field. */
  readonly field: number;
  /** The kinds of its place (`SchemaSite.placeTypes`). */
  readonly placeTypes: readonly Kind[] | undefined;
  /** The candidate whose node it is. */
  readonly edge: EdgeInput;
  /** The candidate that gives the row, where the first one that holds the deciding declaration does not. */
  readonly rowEdge: EdgeInput | undefined;
  /** The declaration that gives the row; null for none. */
  readonly rowContribution: ContributionInput | null;
  /** The declaration that decides the node. */
  readonly decidingContribution: ContributionInput | undefined;
  /** The kinds of the field; on a conflict those that the types which stay leave. */
  readonly kinds: readonly Kind[];
  /** On a conflict, the kinds of the first type that stays (`SchemaSite.namedKinds`). */
  readonly namedKinds: readonly Kind[] | undefined;
  /** The kinds that choose the node, as a bit set. */
  readonly openKinds: number;
  /** Whether one input edits the value whole. */
  readonly isWhole: boolean;
  /** The declaration whose type shares no value with the others, where there is one. */
  readonly conflict: ContributionInput | undefined;
  /** What restricts the value (`SelectedKinds.sources`). */
  readonly sources: readonly ContributionInput[];
  /** Those of them that give settings (`selectFacets`). */
  readonly facets: readonly ContributionInput[];
  /** The contributions that chose the node: all that apply without the types that give way in a conflict. */
  readonly deciders: AppliedContributions['contributions'];
}

/**
 * Choose the node that shows a field for the contributions that apply. While their types share no value, it is the one that the same
 * contributions choose without the types that give way, so a conflict has no rule of its own for the node, its row or its input.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address.
 * @param applied - The contributions that apply.
 * @param inputs - What they state, where a list of it is there already.
 * @param standIn - The candidate that stands for the address where none of these contributions declares it.
 */
export function placeSelection(
  graph: Graph,
  plan: Pick<SelectionPlan, 'twins' | 'candidates' | 'isBranchOnly'>,
  applied: AppliedContributions,
  inputs: readonly ContributionInput[] = applied.contributions.map(({ input }) => input),
  standIn?: EdgeInput,
): PlacedSelection {
  const { contributions: selected, hasSeveralShapes, later, within } = applied;
  const { candidates } = plan;
  const typing = applied.types ?? inputs;
  const leading = findLeadingCandidate(candidates, selected, typing) ?? standIn;
  const hasDeclaration = selected.some(({ input }) => isShape(readSupplierFacts(input)));
  // A tag that branches alone declare, none of which applies.
  const isUnchosenTag = !hasDeclaration && (plan.isBranchOnly || selected.some(({ input }) => input.admissionOnly));
  const leads = leading ?? candidates[0];
  const staticKinds = isUnchosenTag ? readAddressKinds(candidates) : (leads.shape.staticKinds ?? leads.shape.kinds);
  const facets = selectFacets(typing, hasSeveralShapes);
  const hasNullNode = selected.some(({ edge: { shape } }) => isNullOnlyType(shape.kinds));
  const { kinds, isStated, conflict, sources, nodeKinds, typedContribution, statedContribution } =
    solveSelectedKinds(typing, facets, staticKinds, within, hasNullNode);
  const isFixed = isFixedConjunction(candidates);
  // Types that always apply conflict in every form of the field, whose only node is that of the first one.
  if (conflict && !isFixed) {
    const losing = listLosingTypes(sources, typing, candidates);
    const placed = placeSelection(graph, plan, dropLosingTypes(applied, losing), undefined, leading);
    return { ...placed, namedKinds: losing.firstKinds, conflict, sources };
  }
  // Without a stated type nothing restricts the value.
  const openKinds = isStated || !(isUnchosenTag || hasDeclaration) ? foldKinds(kinds) : K_EVERY;
  const findField = (names: readonly Kind[]) => {
    const type = readSelectedType(names);
    return plan.twins.find((id) => graph.ntype[id] === type) ?? -1;
  };
  const hasPlace = (names: readonly Kind[]) => findField(names) >= 0;
  // The alternatives tell the kinds of the value, but what a literal or children imply of them gives the node its row, so it gives the place.
  const implied = statedContribution?.kinds?.explicit === false ? statedContribution.kinds.names : undefined;
  const isImplied = implied !== undefined && (foldKinds(implied) & openKinds & ~K_NULL) !== 0 && hasPlace(implied);
  const deciding = isFixed ? kinds : isImplied ? implied : nodeKinds;
  const decided = findField(deciding);
  const containers = plan.twins.reduce((bits, id) => bits | readContainer(graph, id), 0);
  const standing = findPlace({ deciding, openKinds, containers, leads, selected, candidates }, hasPlace);
  const edge = standing?.edge ?? leads;
  const decider = standing ? findDecider(selected, typedContribution, standing.kinds, edge) : typedContribution;
  const isOtherDecider = decider !== typedContribution;
  return {
    field: !leading ? -1 : standing ? findField(standing.kinds) : decided,
    placeTypes: isFixed ? undefined : (standing?.kinds ?? deciding),
    edge,
    rowEdge: isOtherDecider ? edge : typedContribution && findRowEdge(selected, typedContribution, edge, later),
    // Null stands for none. The row takes this declaration and looks for no other one, so it has the kind of the node that is chosen here.
    rowContribution: (isOtherDecider ? decider : statedContribution) ?? null,
    decidingContribution: typedContribution,
    kinds,
    namedKinds: undefined,
    openKinds,
    isWhole: isEditedWhole(deciding, inputs),
    conflict,
    sources,
    facets,
    deciders: selected,
  };
}

/** Read the container that a node is, as a bit of the `K_*` constants; 0 for a node without children. */
const readContainer = ({ kind }: Graph, id: number): number =>
  kind[id] === OBJECT ? K_OBJECT : kind[id] === ARRAY ? K_ARRAY : 0;
