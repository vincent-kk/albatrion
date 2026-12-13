import type { ModelValue } from '../../../../types/modelData';
import type { LoadProtection } from '../../../../types/sourceState';
import type { ModelObject } from '../../../types/modelObject';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import type { projectField } from '../projectField';
import { projectChild } from '../utils/projectChild';
import { readChildSuppliedValue } from '../utils/readChildSuppliedValue';
import type { ChildContribution, ChildRoute } from './projectionRecipe';

/**
 * Bind a branch's ordered routes with optional evidence for their existing contributions.
 * @param state - Current decisions and formula registers
 * @param object - Accepted named parent value, if present
 * @param array - Accepted positional parent value, if present
 * @param load - Protection scope inherited from the branch
 * @param project - Field projector for a binding that requires evaluation
 * @param refresh - Reuse or refresh a prior reading when its binding is still known
 * @returns A mapping function for both initial routes and previously bound contributions
 */
export function replayBranchProjection(
  state: ProjectionState,
  object: ModelObject | undefined,
  array: readonly ModelValue[] | undefined,
  load: LoadProtection | undefined,
  project: typeof projectField,
  refresh?: (
    previous: ChildContribution,
    supplied: ModelValue,
  ) => ProjectedField | undefined,
): (child: ChildRoute | ChildContribution) => ChildContribution {
  return (child) => {
    const previous = 'field' in child ? child : undefined;
    const token = previous?.token ?? ('route' in child ? child.route : child).path.at(-1);
    const supplied = readChildSuppliedValue(token, object, array);
    const kept = previous && refresh?.(previous, supplied);
    if (previous && kept && previous.field === kept && Object.is(previous.supplied, supplied))
      return previous;
    const route = 'route' in child ? child.route : child;
    const field = kept ?? projectChild(state, route, supplied, load, project);
    return { route, supplied, field };
  };
}
