import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';

import { REPORT } from './listReportingCalls';
import { recordInputs } from './recordInputs';
import { CLOSE } from './stopInputs';
import { stopRecordedInputs } from './stopRecordedInputs';

/**
 * Stop the inputs of every form the engine serves.
 * @param answers - The forms.
 * @param listStops - Chooses the calls to stop an input at.
 * @returns How many forms and inputs were stopped and how many of these exceed a limit, how many stops were chosen and
 *   made, how many of these at the entry that closes the operation and at the one that reports a limit, and the first
 *   difference of each form that has any.
 */
export function stopForms(
  answers: Iterable<ModelAnswer>,
  listStops: Parameters<typeof stopRecordedInputs>[1],
) {
  const found = {
    forms: 0,
    inputs: 0,
    endless: 0,
    chosen: 0,
    stops: 0,
    closing: 0,
    reporting: 0,
  };
  const different: string[] = [];
  for (const answer of answers) {
    const recorded = recordInputs(answer);
    if (typeof recorded === 'string') continue;
    const { stops, differences } = stopRecordedInputs(
      recorded,
      (calls, index) => {
        const chosen = listStops(calls, index);
        found.chosen += chosen.length;
        return chosen;
      },
    );
    found.forms++;
    found.inputs += recorded.inputs.length;
    found.endless += answer.discarded?.length ?? 0;
    found.stops += stops.length;
    found.closing += stops.filter((name) => name === CLOSE).length;
    found.reporting += stops.filter((name) => name === REPORT).length;
    if (differences.length) different.push(answer.name + ' ' + differences[0]);
  }
  return { ...found, different };
}
