import { expect, it } from 'vitest';

import {
  controlsScenarios,
  deriveScenarios,
} from '@aileron/schema-form-scenarios';

import { readScenario } from './readScenario';

it('compares reset with the selected property default', () => {
  const scenario = controlsScenarios.find(
    ({ name }) => name === 'controls.fields-value-layer',
  );
  if (!scenario) throw new Error('Missing field default scenario');
  expect(readScenario(scenario)).toEqual([
    {
      index: 0,
      probe: 'values /field',
      expected: 'ordinary',
      reference: 'ordinary',
      classification: 'same',
    },
    {
      index: 0,
      probe: 'outputValue',
      expected: { field: 'ordinary' },
      reference: { field: 'ordinary' },
      classification: 'same',
    },
  ]);
});

it('compares the conditional clear and its protected reset value', () => {
  const scenario = deriveScenarios.find(
    ({ name }) => name === 'derive.unset-load-and-runtime-edge',
  );
  if (!scenario) throw new Error('Missing conditional clear scenario');
  const readings = readScenario(scenario);
  expect(readings.map(({ classification }) => classification)).toEqual([
    'same',
    'same',
    'same',
    'same',
    'same',
    'same',
  ]);
});

it('loads the scenario input on a form reset after extending its array', () => {
  const readings = readScenario({
    name: 'form-reset-after-array-growth',
    schema: { type: 'array', items: { type: 'string' } },
    initialValue: ['original'],
    steps: [
      { action: 'push', path: '', value: 'new' },
      {
        action: 'resetSubtree',
        path: '',
        expect: { outputValue: ['original', 'new'] },
      },
      { action: 'reset', expect: { outputValue: ['original'] } },
    ],
  });
  expect(readings.map(({ classification }) => classification)).toEqual([
    'same',
    'same',
  ]);
});
