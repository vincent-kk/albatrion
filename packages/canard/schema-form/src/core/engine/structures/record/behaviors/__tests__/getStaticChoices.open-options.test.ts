import { expect, it } from 'vitest';

import { getStaticChoices } from '../utils/options/getStaticChoices';

it('ignores option-shaped class instances and arrays for every static choice', () => {
  class Choices {
    omitEmpty = false;
    omitTrailingEmpty = true;
    trim = true;
    propertyOrder = ['b', 'a'];
  }
  const defaults = getStaticChoices({ schema: {}, hasTypeConflict: false });
  for (const options of [new Choices(), Object.assign([], new Choices())])
    expect(
      getStaticChoices({ schema: { options }, hasTypeConflict: false }),
    ).toBe(defaults);
});

it('keeps the validated trim choice alone and reuses the cache', () => {
  const propertyOrder = ['', '*', 'b', 'a', 'a'];
  const effective = {
    schema: {
      options: {
        omitEmpty: false,
        omitTrailingEmpty: true,
        trim: true,
        propertyOrder,
      },
    },
    hasTypeConflict: false,
  };
  const choices = getStaticChoices(effective);
  expect(choices).toEqual({ trim: true });
  expect(getStaticChoices(effective)).toBe(choices);
  expect(
    getStaticChoices({
      schema: {
        options: { omitEmpty: true, omitTrailingEmpty: false, trim: false },
      },
      hasTypeConflict: false,
    }),
  ).toEqual({ trim: false });
});
