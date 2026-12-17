import type {
  ContributionInput,
  EdgeInput,
  GraphInput,
  GateInput,
  Kind,
} from '../../../../structures/contract/types/graphInput';
import { selectOnEdge } from './selectContributions/selectOnEdge';
import { solveKinds } from './selectContributions/solveKinds';
import { solveStrategy } from './selectContributions/solveStrategy';

/** One candidate edge at an address and whether its parent candidate admits it. */
export interface CandidateEdge {
  /** The candidate edge. */
  readonly edge: EdgeInput;
  /** True when the parent occurrence is live through the edge this candidate is a child of; true at the root. */
  readonly isAdmitted: boolean;
}

/** What the reference selects at one field. */
export interface ReferenceSelection {
  /** For each candidate, in order: whether it is live (admitted and selecting a declaration). */
  readonly liveCandidates: readonly boolean[];
  /** The first live candidate, else the first candidate. */
  readonly anchor: EdgeInput;
  /** The live candidate that selects the first typed facet. */
  readonly typedEdge?: EdgeInput;
  /** Selected contributions in total order. */
  readonly selections: readonly ContributionInput[];
  /** Solved kinds. */
  readonly kinds: readonly Kind[];
  /** True when the selected explicit kinds share nothing. */
  readonly hasTypeConflict: boolean;
  /** The facet that first emptied the intersection. */
  readonly conflict?: ContributionInput;
  /** The strategy, for a live field. */
  readonly strategy: 'branch' | 'terminal';
}

/**
 * The reference selection at one field, written from the contract's rules alone. A candidate selects the
 * contributions whose gates hold and is live when admitted and one of them is a declaration. One candidate gives
 * its selections; several give the union of the admitted candidates' selections, one object once, in total order.
 * The facets are the selected contributions hosted at the field itself that are not admission-only and either
 * join as a conjunction or are the sole selected shape; the type equation and the strategy rule read them.
 * @param form - The form input
 * @param candidates - Every candidate edge at the address, in fold order
 * @param readGateValue - The decision of a gate's condition at this field
 * @returns The selection
 */
export function selectContributions(
  form: GraphInput,
  candidates: readonly CandidateEdge[],
  readGateValue: (gate: GateInput) => boolean | undefined,
): ReferenceSelection {
  const selected = candidates.map(({ edge }) => selectOnEdge(edge, readGateValue));
  const liveCandidates = candidates.map(({ isAdmitted }, index) => isAdmitted && selected[index].some(({ role }) => role === 'declaration'));
  const selections = candidates.length === 1 ? selected[0]
    : [...new Set(selected.filter((_, index) => candidates[index].isAdmitted).flat())].sort(form.compareContributions);
  const shapes = selections.filter(({ role, admissionOnly }) => role === 'declaration' && !admissionOnly);
  const facets = selections.filter((selection) => selection.host.climbSteps === 0 && selection.host.group === undefined &&
    !selection.admissionOnly && (selection.declarationContext === 'conjunction' || (shapes.length === 1 && shapes[0] === selection)));
  const solved = solveKinds(facets, candidates.map(({ edge }) => edge));
  const liveIndex = liveCandidates.indexOf(true);
  const anchor = candidates[liveIndex < 0 ? 0 : liveIndex].edge;
  const { firstTyped } = solved;
  const typedIndex = firstTyped ? liveCandidates.findIndex((isLive, index) => isLive && selected[index].includes(firstTyped)) : -1;
  return {
    liveCandidates,
    anchor,
    ...(typedIndex >= 0 && candidates[typedIndex].edge !== anchor && { typedEdge: candidates[typedIndex].edge }),
    selections,
    kinds: solved.kinds,
    hasTypeConflict: solved.hasTypeConflict,
    ...(solved.conflict && { conflict: solved.conflict }),
    strategy: solveStrategy(anchor, facets, solved.firstTyped, solved.kinds),
  };
}
