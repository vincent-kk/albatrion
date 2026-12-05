import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { buildReachedViewEdit } from './buildReachedViewEdit';
import type { ReachedViewScenario } from './ReachedViewScenario';
import { reachedViewTrialState } from './reachedViewTrialState';
import type { ReachedViewCounts } from './reachedViewTrialState';

/**
 * Change one scalar after mounting a fixed extent of records.
 * @param width - Number of supplied records
 * @param scenario - One edit operation and its installed supply
 * @returns Work spent by the write through its observed output
 */
export function measureReachedView(width: number, scenario: ReachedViewScenario = 'installed-records'): ReachedViewCounts {
  const input = Array.from({ length: width }, () => ({ value: 1 }));
  const index = Math.floor(width / 2);
  const edit = scenario === 'installed-records' ? {
    root: nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { type: 'object', properties: { value: { type: 'number' } } },
        },
      },
    },
    defaultValue: { rows: input },
    validationMode: ValidationMode.None,
    }),
    path: ['rows', index, 'value'],
    reached: [['rows', index, 'value']],
    value: 2,
    expected: { rows: input.map((item, ordinal) => ordinal === index ? { value: 2 } : item) },
  } : buildReachedViewEdit(scenario, width);
  const target = edit.root.find(`/${edit.path.join('/')}`);
  if (!target) throw new Error('Missing mounted trial scalar');
  const counts: ReachedViewCounts = {
    pops: 0, traversalOpens: 0, unchangedSiblings: 0,
    nativeOutputOpens: 0, nativePagedOpens: 0, shiftedRows: 0,
    fullEnqueue: 0, openingSlotChecks: 0, terminalSlotChecks: 0,
    replacedContainerKeyChecks: 0, successChecks: 0, borrowedRuns: 0,
    borrowedRows: 0, borrowedReadingChecks: 0, reboundReadings: 0, observationChildOpens: 0,
  };
  reachedViewTrialState.current = counts;
  reachedViewTrialState.reached = edit.reached;
  try {
    target.setValue(edit.value);
    if (JSON.stringify(edit.root.outputValue) !== JSON.stringify(edit.expected))
      throw new Error('Measured edit changed a value outside the expected reach');
  } finally {
    reachedViewTrialState.current = undefined;
    reachedViewTrialState.reached = [];
  }
  return counts;
}
