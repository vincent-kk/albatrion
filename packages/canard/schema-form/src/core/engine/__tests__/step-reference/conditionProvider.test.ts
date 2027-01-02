import { expect, it } from 'vitest';

import { ajvConditionProvider } from './ajvConditionProvider';
import { predicateForm } from './predicateForm';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { step } from './step';
import type { Schema } from './types';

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

it('keeps a rejected initial null absent from the AJV host view', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      u0: { type: ['string', 'number'] },
      u1: { type: ['integer', 'boolean'] },
      d1: {
        type: ['string', 'number', 'boolean'],
        controls: { derived: '../u0 + 1' },
      },
    },
    allOf: [
      {
        if: { properties: { d1: { minimum: 1 } }, required: ['d1'] },
        then: { properties: { u1: { type: 'boolean' } } },
      },
    ],
  };
  const result = step(
    schema,
    undefined,
    { kind: 'load', value: { u1: 1, d1: null } },
    { conditionProvider: ajvConditionProvider() },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('/u1')).toMatchObject({
    value: 1,
    types: ['integer', 'boolean'],
  });
});
