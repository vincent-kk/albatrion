import { expect, it } from 'vitest';

import { arrayScenarios, unionScenarios } from '@aileron/schema-form-scenarios';

import { isRecord } from '../isRecord';
import { step } from '../step';
import { applyScenarioStep } from './applyScenarioStep';
import { readScenario } from './readScenario';

it('exhausts the Solve budget when type selection reads a derived copy', () => {
  for (const { scenarios, name } of [
    {
      scenarios: unionScenarios,
      name: 'union.feedback-indirect-nonconvergent',
    },
    { scenarios: arrayScenarios, name: 'array.source-b-indirect-feedback' },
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
    expect(
      readScenario(scene).filter(
        ({ classification }) => classification === 'differs',
      ),
    ).toEqual([]);
  }
});
