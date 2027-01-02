import { restateVacantItems } from '../../fixtures/restateVacantItems';
import { step } from '../../step-reference/step';
import type { MemberReport, State, Switches } from '../../step-reference/types';
import type { BatchMemberReading, ProbeForm, ProbeOperation } from '../types';
import { discardFailedInput } from './discardFailedInput';
import { referenceAction } from './referenceAction';

/**
 * Run an operation and capture the published outputs after each batch member.
 * @param form - Authored declarations.
 * @param previous - Prior reference commit, absent for the initial load.
 * @param operation - Shared public operation or saved-output request.
 * @param switches - Predicate provider and admission policy for this run.
 * @returns Reference commit and in-batch outputs.
 */
export function stepOperation(
  form: ProbeForm,
  previous: State | undefined,
  operation: ProbeOperation,
  switches: Switches,
) {
  const reportMembers: (readonly MemberReport[])[] = [];
  const record = (reports: readonly MemberReport[]) => {
    reportMembers.push(reports);
  };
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
        output: restateVacantItems(next.readings).get('')?.output,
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
    const result = step(
      form.schema,
      previous,
      { kind: 'batch', writes },
      switches,
      0,
      undefined,
      record,
    );
    return {
      result,
      reportMembers,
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
  const result = discardFailedInput(
    previous,
    step(
      form.schema,
      previous,
      referenceAction(action),
      switches,
      0,
      undefined,
      record,
    ),
  );
  return {
    result,
    reportMembers,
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
