import { expect, it } from 'vitest';

import { ajvConditionProvider } from './ajvConditionProvider';
import { predicateForm } from './predicateForm';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { step } from './step';

it('keeps both branches inactive when the provider cannot compile the predicate', () => {
  const result = step(predicateForm, undefined, {
    kind: 'load',
    value: { input: 7 },
  });
  expect(result.readings.get('')?.output).toEqual({ input: 7 });
});

it.each([
  [7, 'large'],
  [4, 'small'],
] as const)(
  'uses a supplied predicate over the host view for %i',
  (input, result) => {
    const loaded = step(
      predicateForm,
      undefined,
      { kind: 'load', value: { input } },
      { conditionProvider: ajvConditionProvider() },
    );
    expect(loaded.readings.get('')?.output).toEqual({ input, result });
  },
);

it('lets the supplied AJV predicate read a protected initial null', () => {
  const entry = catalogue.find(
    ({ line }) => line === 'settlement/derived-null-satisfies-if-at-load',
  );
  if (!entry) throw new Error('Missing derived-null guard scene');
  const switches = {
    undecidedDirectStartsLive: undefined,
    conditionProvider: ajvConditionProvider(),
  };
  expect(
    classifyScene(entry, 'sequential', switches).comparison.readings,
  ).toMatchObject({
    'value /u1': true,
    'types /u1': ['boolean'],
  });
});
