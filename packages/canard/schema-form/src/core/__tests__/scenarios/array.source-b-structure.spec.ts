import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it } from 'vitest';

import { arrayScenarios } from '@aileron/schema-form-scenarios';

import type { FormErrorRecord } from '@/schema-form/errors';

import { isTestFieldNode } from '../fixtures/testFieldNode';
import { createCoreScenarioAdapter } from './utils/createCoreScenarioAdapter';
import { runScenario } from './utils/runScenario';

const scenario = arrayScenarios.find(
  ({ name }) => name === 'array.source-b-structure',
);
if (!scenario) throw new Error('array.source-b-structure scenario is missing');

// filid:contract scenario-array-source-b
describe('array structure after direct type selection', () => {
  it('58C-01 fills the selected array without a budget error', async () => {
    const adapter = createCoreScenarioAdapter(scenario);
    const records: FormErrorRecord[] = [];
    adapter.root.runtime.errorReporter = {
      hasConsumer: () => true,
      report: (record) => records.push(record),
    };
    expect(adapter.root.find('/items')).toBeNull();

    await runScenario(scenario, adapter);

    const host = adapter.root.find('/items');
    if (!isTestFieldNode(host)) throw new Error('Expected a runtime FieldNode');
    expect(host.children).toEqual([
      expect.objectContaining({ path: '/items/0', source: 'filled' }),
    ]);
    expect(host.source).toEqual(['filled']);
    expect(host?.extras).toBeUndefined();
    expect(host.value).toEqual(['filled']);
    expect(host.outputValue).toEqual(['filled']);
    expect(readRetiredObservation(host, '__nextItemKey__')).toBeGreaterThan(0);
    expect(records.filter((record) => record.level === 'error')).toEqual([]);
  });
});
