import { expect, it } from 'vitest';

import { arrayScenarios, unionScenarios } from '@aileron/schema-form-scenarios';

import { isRecord } from '../isRecord';
import { step } from '../step';
import { applyScenarioStep } from './applyScenarioStep';
import { readScenario } from './readScenario';

it('exhausts the Solve budget when type selection reads a derived copy', () => {
  for (const { scenarios, name, differing } of [
    {
      scenarios: unionScenarios,
      name: 'union.feedback-indirect-nonconvergent',
      differing: [
        ['values /a', undefined, '0'],
        ['values /copy', undefined, false],
        ['outputValue', {}, { a: '0', copy: false }],
      ],
    },
    {
      scenarios: arrayScenarios,
      name: 'array.source-b-indirect-feedback',
      differing: [
        ['values /a', 'ready', '0'],
        ['values /copy', 'ready', false],
        [
          'outputValue',
          { flag: false, a: 'ready', copy: 'ready' },
          { flag: true, a: '0', copy: false },
        ],
      ],
    },
  ]) {
    const scene = scenarios.find((scenario) => scenario.name === name);
    if (!scene || !isRecord(scene.schema))
      throw Error('Missing feedback scene ' + name);
    const [action] = scene.steps;
    const before = step(scene.schema, undefined, {
      kind: 'load',
      value: scene.initialValue,
    });
    const result = applyScenarioStep(
      scene.schema,
      before,
      action,
      scene.initialValue,
      {},
    );
    expect(result.error?.kind).toBe('solve');
    expect(result.error?.members.map(({ path }) => path)).toEqual([
      '/copy',
      '',
      '',
    ]);
    // The scenes expect the discarded input to leave the form as it was; this reference keeps what it had written.
    expect(
      readScenario(scene)
        .filter(({ classification }) => classification === 'differs')
        .map(({ probe, expected, reference }) => [probe, expected, reference]),
    ).toEqual(differing);
  }
});
