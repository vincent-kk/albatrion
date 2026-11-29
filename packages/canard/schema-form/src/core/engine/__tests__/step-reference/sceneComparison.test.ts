import { expect, it } from 'vitest';

import { ajvConditionProvider } from './ajvConditionProvider';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { expectedClasses } from './scene-comparison/expectedClasses';

it('classifies every requirement and boundary scene in each authored mode', () => {
  const switches = {
    undecidedDirectStartsLive: undefined,
    conditionProvider: ajvConditionProvider(),
  };
  const actual = catalogue.flatMap((entry) =>
    entry.scene.modes.map((mode) => {
      const { classification, stripped } = classifyScene(entry, mode, switches);
      const row = [entry.file, entry.line, mode, classification];
      if (stripped) row.push(stripped.classification);
      return row.join(' | ');
    }),
  );
  expect(actual).toEqual(expectedClasses);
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
