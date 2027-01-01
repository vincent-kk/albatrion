import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  NUMBER,
  mount,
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
    form
      .inactive!.owners.get(0)
      ?.entries.map(({ path, value }) => [path, value]);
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

/** The paths of the values that hidden fields keep, in the order of the list. */
const listPaths = (form: ReturnType<typeof mount>) =>
  form.inactive!.owners.get(0)?.entries.map(({ path }) => path);

/** Rows while `/on` is 0. */
const asRows = {
  controls: { active: '/on === 0' },
  properties: { s: { items: NUMBER } },
};
/** Names of a field that shows while `/on` is 1. */
const asNames = {
  properties: {
    s: { properties: { x: NUMBER }, controls: { active: '/on === 1' } },
  },
};

it.each([
  ['names', 'rows', [asNames, asRows], ['/s/x', '/s/0', '/s/1']],
  ['rows', 'names', [asRows, asNames], ['/s/0', '/s/1', '/s/x']],
])(
  'lists what an address keeps under its %s before what it keeps under its %s, which are declared later',
  (_first, _second, allOf, order) => {
    const form = mount(
      compileForm({
        type: 'object',
        properties: {
          on: NUMBER,
          give: {
            ...NUMBER,
            controls: { inject: () => ({ '/on': 1, '/s': { x: 9 } }) },
          },
        },
        allOf,
      } as Parameters<typeof compileForm>[0]),
      { on: 0, s: [4, 5] },
    );
    run(form, { ...set(1), target: { segments: ['give'] } } as OperationInput);
    expect(listPaths(form)).toEqual(order);
  },
);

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

// The rows end with the list, so nothing brings their values back.
it.each([[[asObject, asList]], [[asList, asObject]]])(
  'lists no rows of a list that the default of a name replaced by an object',
  (allOf) => {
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
    expect(listPaths(form)).toEqual(['/s/x']);
  },
);
