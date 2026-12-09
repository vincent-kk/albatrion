import { expect, it } from 'vitest';

import { arrayScenarios } from '@aileron/schema-form-scenarios';

import { ajvConditionProvider } from './ajvConditionProvider';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { expectedClasses } from './scene-comparison/expectedClasses';
import { readScenario } from './scene-comparison/readScenario';

it('classifies the requirements, boundary scenes, and opaque tuple tail scenarios', () => {
  const switches = {
    undecidedDirectStartsLive: undefined,
    conditionProvider: ajvConditionProvider(),
  };
  const actual = catalogue.flatMap((entry) =>
    entry.scene.modes.map((mode) => {
      const { classification } = classifyScene(entry, mode, switches);
      return [entry.file, entry.line, mode, classification].join(' | ');
    }),
  );
  const tupleScenes = ['array.extra-becomes-node', 'array.extras-tail'].map(
    (name) => {
      const scenario = arrayScenarios.find((record) => record.name === name);
      if (!scenario) throw new Error('Expected tuple scene ' + name);
      const readings = readScenario(scenario, switches);
      const classification =
        readings.length &&
        readings.every((row) => row.classification === 'same')
          ? 'same'
          : readings.some((row) => row.classification === 'differs')
            ? 'differs'
            : 'outside';
      return ['scenarios/array', name, 'sequential', classification].join(
        ' | ',
      );
    },
  );
  expect([...actual, ...tupleScenes]).toEqual(expectedClasses);
});

it('publishes the recovered formula without its superseded failure', () => {
  const entry = catalogue.find(({ line }) =>
    line.endsWith('/derived-reevaluates-successfully-after-a-default'),
  );
  if (!entry) throw new Error('Expected a default recovery fixture');
  expect(classifyScene(entry, 'sequential').comparison.readings).toEqual({
    'value /a': 'B',
    'value /b': 'B',
    thrown: [],
    reports: [],
    status: 'stable',
  });
});
