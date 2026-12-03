import { ajvConditionProvider } from '../../step-reference/ajvConditionProvider';
import { step } from '../../step-reference/step';
import type { State, Switches } from '../../step-reference/types';
import type { BatchMemberReading, ProbeForm, ProbeOperation } from '../types';
import { referenceAction } from './referenceAction';

/** Synchronous schema predicate compiler reused across the replay corpus. */
const conditionProvider = ajvConditionProvider();

/**
 * Run an operation and capture the published outputs after each batch member.
 * @param form - Authored declarations.
 * @param previous - Prior reference commit, absent for the initial load.
 * @param operation - Shared public operation or saved-output request.
 * @param options - Policy and mounted inactive resolvers for this run.
 * @returns Reference commit and in-batch outputs.
 */
export function stepOperation(
  form: ProbeForm,
  previous: State | undefined,
  operation: ProbeOperation,
  options: Switches,
) {
  const switches = { ...options, conditionProvider };
  if ('kind' in operation && operation.kind === 'batch') {
    const writes = operation.writes.map(referenceAction);
    // The interpreter's batch retains failures from each member. Replaying its
    // pure operations also exposes the published state at every call boundary.
    const intermediate: BatchMemberReading[] = [];
    const members: { result: ReturnType<typeof step>; previous?: State }[] = [];
    let cursor = previous;
    for (const write of writes) {
      const next = step(form.schema, cursor, write, switches);
      intermediate.push({
        output: next.readings.get('')?.output,
        misfit: [...next.readings]
          .filter(([, reading]) => reading.isLive)
          .map(([path, reading]): [string, boolean] => [
            path,
            reading.isMisfit === true,
          ])
          .sort(),
      });
      members.push({ result: next, previous: cursor });
      cursor = next.state;
    }
    return {
      result: step(form.schema, previous, { kind: 'batch', writes }, switches),
      intermediate,
      members,
    };
  }
  const action =
    'kind' in operation && operation.kind === 'reload-output'
      ? ({
          kind: 'load',
          value: (previous?.failedReadings ?? previous?.committed)?.get('')
            ?.output,
        } satisfies ProbeOperation)
      : operation;
  const result = step(form.schema, previous, referenceAction(action), switches);
  return {
    result,
    intermediate: [],
    members: [
      {
        result,
        previous:
          'kind' in action && action.kind === 'load' ? undefined : previous,
      },
    ],
  };
}
