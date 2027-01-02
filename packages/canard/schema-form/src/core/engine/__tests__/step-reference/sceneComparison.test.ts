import { expect, it } from 'vitest';

import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';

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
