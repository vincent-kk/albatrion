import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { ModelValue } from '../../../../../types/modelData';
import type { ProjectionState } from '../../../../types/projectionState';
import type { ModelObject } from '../../../../types/modelObject';
import type { projectField } from '../../projectField';
import { projectChild } from '../../utils/projectChild';
import { readChildSuppliedValue } from '../../utils/readChildSuppliedValue';
import type { ChildContribution } from '../../recipes/projectionRecipe';
import type { CandidateReach } from '../rows/CandidateProjection';
import type { CandidateBranch, CandidateChildBindings } from './candidateBranch';
import { verifyTrace } from '../../../../../../utils/trace/verifyTrace';

/**
 * Reproject edited children of a branch with the same inherited binding channels.
 * @param state - Current undecided layout and source store
 * @param before - Complete predecessor branch
 * @param bindings - Current channels used for grouping and provision
 * @param object - Accepted named input
 * @param array - Accepted positional input
 * @param sources - Source installation belonging to this selection
 * @param project - Common projector for dirty routes
 * @param reach - This parent occurrence’s typed edit frontier
 * @returns Shared ordered contributions, or absence when regrouping is required
 */
export function replayCandidateChildren(
  state: ProjectionState,
  before: CandidateBranch,
  bindings: CandidateChildBindings,
  object: ModelObject | undefined,
  array: readonly ModelValue[] | undefined,
  sources: ProjectionState['input']['sources'],
  project: typeof projectField,
  reach: CandidateReach | undefined,
): { branch: CandidateBranch; changed: readonly number[] } | undefined {
  if (
    reach?.all ||
    !verifyTrace([true, state.input.sources], [before.usesInstalledSources, sources])
  ) return undefined;

  const tokens = new Set(reach?.children?.keys());
  if (!verifyTrace([before.object], [object])) {
    const previous = before.object;
    for (const token of Object.keys(previous ?? {}))
      if (!object || !hasOwnProperty(object, token) ||
        !verifyTrace([previous?.[token]], [object[token]])) tokens.add(token);
    for (const token of Object.keys(object ?? {}))
      if (!previous || !hasOwnProperty(previous, token)) tokens.add(token);
  }
  const arraySupplyChanged = !verifyTrace([before.array], [array]) &&
    (bindings.owner.source.storage !== 'split' ||
      !verifyTrace([before.owner.source.array], [bindings.owner.source.array]));
  if (arraySupplyChanged && Array.isArray(before.array))
    for (const token of before.array.keys()) tokens.add(token);
  if (arraySupplyChanged && array)
    for (const token of array.keys()) tokens.add(token);

  const ordered = [...tokens].flatMap((token) => {
    const ordinal = before.ordinals.get(token);
    return ordinal === undefined ? [] : [{ ordinal, token }];
  }).sort((left, right) => left.ordinal - right.ordinal);
  const changed: number[] = [];
  const edits: [number, ChildContribution][] = [];
  for (const { ordinal, token } of ordered) {
    const route = before.routeAt(ordinal);
    if (!route) continue;
    const supplied = readChildSuppliedValue(token, object, array);
    const field = projectChild(state, route, supplied, before.load, project, reach?.children?.get(token));
    edits.push([ordinal, { route, supplied, field }]);
    changed.push(ordinal);
  }
  const contributions = before.contributions.patching(edits);
  return { branch: { ...before, ...bindings, object, array, contributions }, changed };
}
