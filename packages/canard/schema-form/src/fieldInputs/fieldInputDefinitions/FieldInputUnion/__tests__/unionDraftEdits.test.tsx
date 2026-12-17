import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { renderUnionDraft } from './fixtures/renderUnionDraft';

afterEach(cleanup);

/** Selected kind lists and their readable nonempty drafts. */
const cases = [
  {
    kinds: ['number'],
    readings: [
      ['2', 2],
      ['2.0', 2],
      ['1', 1],
    ],
  },
  { kinds: ['boolean'], readings: [['true', true]] },
  {
    kinds: ['number', 'boolean'],
    readings: [
      ['2', 2],
      ['2.0', 2],
      ['1', 1],
      ['true', true],
    ],
  },
  {
    kinds: ['string', 'number', 'boolean'],
    readings: [
      ['2', '2'],
      ['2.0', '2.0'],
      ['1', '1'],
      ['true', 'true'],
      ['abc', 'abc'],
    ],
  },
  {
    kinds: ['number', 'null'],
    readings: [
      ['2', 2],
      ['2.0', 2],
      ['1', 1],
    ],
  },
] as const;

/** The authored union includes every kind selected by the tests. */
const authored = ['string', 'number', 'boolean', 'null'] as const;

it.each(cases)(
  'sends each readable spelling once under $kinds',
  ({ kinds, readings }) => {
    const form = renderUnionDraft(
      authored,
      kinds,
      true,
      kinds[0] === 'boolean' ? false : 7,
    );
    const input = form.input();
    act(() => input.focus());

    for (const [draft, reading] of readings) {
      const previousReading = form.field().value;
      form.emissions.mockClear();
      form.formChanges.mockClear();
      form.edit(input, draft);
      expect(form.emissions.mock.calls).toEqual([[draft]]);
      expect(form.field().source).toBe(draft);
      expect(form.field().value).toBe(reading);
      if (previousReading !== reading)
        expect(form.formChanges.mock.lastCall?.[0]).toMatchObject({
          v: reading,
        });
      expect(form.input()).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(input.value).toBe(draft);
      expect(input.selectionStart).toBe(1);
      expect(input.selectionEnd).toBe(1);
    }

    form.emissions.mockClear();
    fireEvent.blur(input);
    expect(form.emissions).not.toHaveBeenCalled();
    expect(form.input()).toBe(input);
  },
);

it.each([
  { kinds: ['number'], seed: '2', reading: 2 },
  { kinds: ['boolean'], seed: 'true', reading: true },
  { kinds: ['number', 'boolean'], seed: '2', reading: 2 },
  { kinds: ['number', 'null'], seed: '2', reading: 2 },
] as const)(
  'keeps an unread draft under $kinds until blur',
  ({ kinds, seed, reading }) => {
    const form = renderUnionDraft(
      authored,
      kinds,
      true,
      kinds[0] === 'boolean' ? false : 7,
    );
    const input = form.input();
    act(() => input.focus());
    form.edit(input, seed);
    form.emissions.mockClear();
    form.edit(input, 'abc');
    expect(form.emissions).not.toHaveBeenCalled();
    expect(form.field().source).toBe(seed);
    expect(form.field().value).toBe(reading);
    expect(form.input()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('abc');
    expect(input.selectionStart).toBe(1);
    fireEvent.blur(input);
    expect(input.value).toBe(seed);
    expect(form.emissions).not.toHaveBeenCalled();
  },
);

it.each(cases)('sends undefined once on clear under $kinds', ({ kinds }) => {
  const form = renderUnionDraft(
    authored,
    kinds,
    true,
    kinds[0] === 'boolean' ? false : 7,
  );
  const input = form.input();
  act(() => input.focus());
  form.edit(input, '');
  expect(form.emissions.mock.calls).toEqual([[undefined]]);
  expect(form.field().source).toBeUndefined();
  expect(form.field().value).toBeUndefined();
  expect(form.input()).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(input.selectionStart).toBe(0);
  fireEvent.blur(input);
  expect(form.emissions.mock.calls).toEqual([[undefined]]);
});
