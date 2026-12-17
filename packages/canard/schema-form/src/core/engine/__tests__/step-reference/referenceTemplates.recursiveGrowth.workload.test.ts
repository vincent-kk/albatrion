import { expect, it } from 'vitest';

import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';

it('bounds recursive shape growth through one inherited default declaration', () => {
  const entry = catalogue.find(
    ({ line }) => line === 'budget/recursive-default-expansion-exhausts-budget',
  );
  if (!entry) throw new Error('Missing recursive defaults scene');
  expect(classifyScene(entry, 'sequential').comparison.readings).toMatchObject({
    budget: 'default',
    thrown: ['load default'],
  });
});
