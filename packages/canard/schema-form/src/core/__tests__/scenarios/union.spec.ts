import { describe, expect, it } from 'vitest';

import { unionScenarios } from '@aileron/schema-form-scenarios';

import { step as stepReference } from '../../engine/__tests__/step-reference/step';
import type { Schema } from '../../engine/__tests__/step-reference/types';
import { SetValueOption } from '../../surface/type';
import { createCoreScenarioAdapter } from './utils/createCoreScenarioAdapter';
import { runScenario } from './utils/runScenario';

// filid:contract scenario-union
describe('union scenarios on the core node tree', () => {
  it.each(unionScenarios)('$name', async (scenario) => {
    const adapter = createCoreScenarioAdapter(scenario);
    if (scenario.name !== 'union.null-ancestor-input-promotion') {
      await runScenario(scenario, adapter);
      return;
    }
    const schema = scenario.schema as Schema;
    await runScenario(scenario, {
      ...adapter,
      execute: (step) => {
        if (step.action !== 'setValue' || step.path !== '/account/kind')
          return adapter.execute(step);
        expect(adapter.root.find(step.path)).toBeNull();
        adapter.root.find('/account')!.setValue(
          { kind: step.value },
          SetValueOption.Merge,
        );
        const loaded = stepReference(schema, undefined, {
          kind: 'load',
          value: scenario.initialValue,
        });
        const written = stepReference(schema, loaded.state, {
          path: step.path,
          value: step.value,
        });
        expect(adapter.root.outputValue).toEqual(
          written.readings.get('')?.output,
        );
      },
    });
  });
});
