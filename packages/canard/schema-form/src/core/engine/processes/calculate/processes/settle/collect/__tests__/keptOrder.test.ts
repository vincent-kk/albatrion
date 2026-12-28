import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

/** A row whose field shows while `/on` has a value. */
const rowShownAt = (value: number) => ({
  type: 'object',
  properties: { x: { ...NUMBER, controls: { active: `/on === ${value}` } } },
});
const set = (value: number): OperationInput => ({
  kind: 'write',
  origin: 'call',
  mode: 'replace',
  target: { segments: ['on'] },
  value,
});

it('follows the rows that take the places of others with the same kept values', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        on: NUMBER,
        rows: {
          type: 'array',
          prefixItems: [rowShownAt(1), rowShownAt(2)],
          items: NUMBER,
        },
      },
    } as Parameters<typeof compileForm>[0]),
    { on: 0, rows: [{ x: 9 }, { x: 9 }] },
  );
  const listKept = () =>
    form.inactive!.owners.get(0)?.entries.map(({ path, value }) => [path, value]);
  const kept = [
    ['/rows/0/x', 9],
    ['/rows/1/x', 9],
  ];
  expect(listKept()).toEqual(kept);
  // Each place declares its own row, so other occurrences stand there now with the same kept values.
  run(form, {
    kind: 'array',
    target: { segments: ['rows'] },
    verb: { kind: 'insert', index: 0, value: { x: 9 } },
  });
  expect(listKept()).toEqual(kept);
  expect(run(form, set(1))).toMatchObject({ kind: 'settled' });
  expect(listKept()).toEqual([['/rows/1/x', 9]]);
  run(form, set(0));
  expect(listKept()).toEqual(kept);
});

/** Shows while `/on` is 3 or 4, and its field while it is 3. */
const asObject = {
  controls: { active: '/on === 3 || /on === 4' },
  properties: {
    s: {
      type: 'object',
      properties: {
        x: { ...NUMBER, default: 3, controls: { active: '/on !== 4' } },
      },
    },
  },
};
const asList = {
  controls: { active: '/on === 1' },
  properties: { s: { type: 'array', items: NUMBER } },
};

it.each([
  ['an object', 'a list', [asObject, asList], ['/s/x', '/s/0', '/s/1']],
  ['a list', 'an object', [asList, asObject], ['/s/0', '/s/1', '/s/x']],
])(
  'lists what an address keeps as %s before what it keeps as %s, which is declared later',
  (_first, _second, allOf, order) => {
    const form = mount(
      compileForm({
        type: 'object',
        properties: { on: NUMBER },
        allOf,
      } as Parameters<typeof compileForm>[0]),
      { on: 1, s: [4, 5] },
    );
    run(form, set(3));
    run(form, set(4));
    expect(
      form.inactive!.owners.get(0)?.entries.map(({ path }) => path),
    ).toEqual(order);
  },
);
