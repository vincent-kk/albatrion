import { openPublicationCapture } from '../../projection/publication/openPublicationCapture';
import type { InstanceId } from '../../../../types/address';
import type { SolveInput } from '../../../../types/solve';
import { createLineage } from '../../../../utils/budget/createLineage';

/** Empty liveness after the current Solve consumes its predecessor. */
const NO_PREDECESSOR_INSTANCES: ReadonlySet<InstanceId> = new Set();

/**
 * Own the predecessor inputs that are needed only during synchronous collection.
 * @param requested - Caller-owned Solve inputs, including checkpoint comparison data
 * @returns An invocation-local projection input and the release for its predecessor links.
 */
export function ownSolveInputs(requested: SolveInput) {
  const { canonicalBindings } = requested;
  const closePublication = openPublicationCapture(canonicalBindings?.previous);
  let previous = canonicalBindings?.previous;
  let previouslyLiveInstances = requested.previouslyLiveInstances;
  let registerProjectionUndo = canonicalBindings?.registerProjectionUndo;
  const input: SolveInput = {
    ...requested,
    stepLineage: requested.stepLineage ?? createLineage(
      requested.provenance.map(({ inheritedCounts }) => inheritedCounts),
    ),
    get previouslyLiveInstances() { return previouslyLiveInstances; },
    ...(canonicalBindings && {
      canonicalBindings: {
        ...canonicalBindings,
        get previous() { return previous; },
        get registerProjectionUndo() { return registerProjectionUndo; },
      },
    }),
  };
  return {
    input,
    close() {
      closePublication();
      previous = undefined;
      previouslyLiveInstances = NO_PREDECESSOR_INSTANCES;
      registerProjectionUndo = undefined;
    },
  };
}
