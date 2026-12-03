import { ajvConditionProvider } from '../../step-reference/ajvConditionProvider';
import { step } from '../../step-reference/step';
import { stepWithReports } from '../../step-reference/stepWithReports';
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
 * @param saved - Engine's saved output when a reload is requested.
 * @param options - Policy and mounted inactive resolvers for this run.
 * @returns Reference commit and in-batch outputs.
 */
export function stepOperation(
  form: ProbeForm,
  previous: State | undefined,
  operation: ProbeOperation,
  saved: unknown,
  options: Switches,
) {
  const switches = { ...options, conditionProvider };
  if ('kind' in operation && operation.kind === 'batch') {
    const writes = operation.writes.map(referenceAction);
    // The interpreter's batch retains failures from each member. Replaying its
    // pure operations also exposes the published state at every call boundary.
    const intermediate: BatchMemberReading[] = [];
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
      cursor = next.state;
    }
    return {
      ...stepWithReports(form.schema, previous, { kind: 'batch', writes }, switches),
      intermediate,
    };
  }
  const action =
    'kind' in operation && operation.kind === 'reload-output'
      ? ({ kind: 'load', value: saved } satisfies ProbeOperation)
      : operation;
  return {
    ...stepWithReports(form.schema, previous, referenceAction(action), switches),
    intermediate: [],
  };
}
