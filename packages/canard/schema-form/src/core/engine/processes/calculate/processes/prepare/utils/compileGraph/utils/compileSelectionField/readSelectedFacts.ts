import { keepMemo } from '../../../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../../../foundations/utils/cache/readMemo';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../structures/graph/types/selection';
import { readEmptyStart } from '../readEmptyStart';
import { readStaticFlags } from '../readStaticFlags';
import { selectFacets } from '../selectFacets';
import { readActiveBranches } from '../../../../../../structures/state/utils/selections/readActiveBranches';
import { readSelectedRules } from '../../../../../../structures/state/utils/selections/readSelectedRules';
import { layOutByValue } from './readSelectedFacts/layOutByValue';
import { listDeclarations } from './readSelectedFacts/listDeclarations';
import { placeSelection } from './readSelectedFacts/placeSelection';

/**
 * Give the facts determined by the selected contributions, one object for a selection that was used lately.
 * @param graph - The template containing the address's possible fields.
 * @param plan - The address's ordered contributions and latest results. Where no selected one has kinds, the field has those of the
 *   candidate that carries the first of them; without any, those of the first candidate.
 * @param applied - The selected contributions in their orders.
 * @returns The canonical facts of this selection.
 */
export function readSelectedFacts(graph: Graph, plan: Pick<SelectionPlan, 'facts' | 'twins' | 'candidates' | 'isBranchOnly'>, applied: AppliedContributions): SelectedFacts {
  const { key, contributions: selected, settings, written, hasSeveralShapes, types } = applied;
  const cached = readMemo(plan.facts, key);
  if (cached) return cached;
  const only = plan.candidates.length === 1 ? plan.candidates[0] : undefined;
  // The place of a template can put the contributions, or their settings, in another order.
  const isOwnOrder =
    !settings &&
    only?.contributions.length === selected.length &&
    selected.every(({ input }, index) => input === only.contributions[index]);
  const { field, placeTypes, edge, rowEdge, rowContribution, decidingContribution, kinds, namedKinds, openKinds, isWhole, conflict, sources, facets: placeFacets, deciders } =
    placeSelection(graph, plan, applied, isOwnOrder ? only.contributions : undefined);
  const selections = isOwnOrder ? only.contributions : listDeclarations(selected, rowEdge);
  const facets = isOwnOrder && !types && !conflict ? placeFacets : selectFacets(selections, hasSeveralShapes);
  const rules = readSelectedRules(selected, facets, settings);
  const facts = layOutByValue(graph, plan, {
    key, field, placeTypes, edge, typedEdge: rowEdge, selections,
    settings: settings && Object.freeze(settings),
    written: written && Object.freeze(written),
    hasSeveralShapes, typedContribution: rowContribution, kinds, namedKinds,
    hasTypeConflict: conflict !== undefined, conflict,
    activeGatedBranches: readActiveBranches(selections),
    accept: conflict ? 0 : openKinds,
    openKinds,
    isEditedWhole: isWhole ? true : undefined,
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
  }, selected, { deciders, decidingContribution });
  keepMemo(plan.facts, key, facts);
  return facts;
}
