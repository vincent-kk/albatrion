import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { renderUnionDraft } from './fixtures/renderUnionDraft';

afterEach(cleanup);

/** A union with a string kind that a sibling condition can remove. */
const wide = ['string', 'number', 'boolean'] as const;

it.each([
  { name: 'narrowing', startsNarrow: false, before: '2', after: 2 },
  { name: 'widening', startsNarrow: true, before: 2, after: '2' },
])(
  'refreshes once after $name changes the reading and sends no draft',
  ({ startsNarrow, before, after }) => {
    const form = renderUnionDraft(wide, ['number'], startsNarrow, 7);
    const input = form.input();
    act(() => input.focus());
    form.edit(input, '2');
    expect(form.input()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(form.field().source).toBe('2');
    expect(form.field().value).toBe(before);

    const mounted = form.mounts.mock.calls.length;
    form.emissions.mockClear();
    form.setNarrow(!startsNarrow);
    expect(form.emissions).not.toHaveBeenCalled();
    expect(form.field().source).toBe('2');
    expect(form.field().value).toBe(after);
    expect(form.input()).not.toBe(input);
    expect(form.mounts).toHaveBeenCalledTimes(mounted + 1);
    expect(form.input().value).toBe('2');
  },
);

it('keeps the number spelling through a boolean-only misfit and back', () => {
  const form = renderUnionDraft(['boolean', 'number'], ['boolean'], false, 7);
  const input = form.input();
  act(() => input.focus());
  form.edit(input, '1');
  expect(form.input()).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(form.field().source).toBe('1');
  expect(form.field().value).toBe(1);

  form.emissions.mockClear();
  form.setNarrow(true);
  expect(form.field().source).toBe('1');
  expect(form.field().value).toBeUndefined();
  expect(form.field().isMisfit).toBe(true);
  expect(form.input().getAttribute('aria-invalid')).toBe('true');
  expect(form.input().value).toBe('');

  form.setNarrow(false);
  expect(form.field().source).toBe('1');
  expect(form.field().value).toBe(1);
  expect(form.field().isMisfit).toBe(false);
  expect(form.input().value).toBe('1');
  expect(form.emissions).not.toHaveBeenCalled();
});

it('keeps the focused draft when one batch restores the initial kinds', () => {
  const form = renderUnionDraft(wide, ['number'], false, 7);
  const input = form.input();
  act(() => input.focus());
  form.edit(input, '2.0');
  expect(form.field().source).toBe('2.0');
  expect(form.field().value).toBe('2.0');
  const mounted = form.mounts.mock.calls.length;
  form.emissions.mockClear();

  form.roundTrip();
  expect(form.emissions).not.toHaveBeenCalled();
  expect(form.field().source).toBe('2.0');
  expect(form.field().value).toBe('2.0');
  expect(form.input()).toBe(input);
  expect(form.mounts).toHaveBeenCalledTimes(mounted);
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('2.0');
  expect(input.selectionStart).toBe(1);
  expect(input.selectionEnd).toBe(1);
});
