import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { FieldNodeEventType } from '../../record';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** A tuple with two fixed places and no declared tail. */
const tuple: BlueprintSchema = {
  type: 'array',
  prefixItems: [{ type: 'string' }, { type: 'number' }],
};

/** A form that exposes the tuple as a child. */
const schema: BlueprintSchema = {
  type: 'object',
  properties: { focus: tuple },
};

// filid:contract settle-tuple-place-lifetime
it('keeps both empty tuple nodes when replacing a rejected source', () => {
  const { at } = mountPublicTree(schema, { focus: 'bad' });
  const focus = at('/focus');
  const first = at('/focus/0');
  const second = at('/focus/1');
  const childrenEvents: number[] = [];
  const unsubscribe = focus.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateChildren) childrenEvents.push(type);
  });

  focus.setValue({ '0': 'left' });
  unsubscribe();

  expect(focus.source).toEqual({ '0': 'left' });
  expect(focus.isMisfit).toBe(true);
  expect(focus.value).toEqual([]);
  expect.soft(at('/focus/0') === first).toBe(true);
  expect.soft(at('/focus/1') === second).toBe(true);
  expect(childrenEvents).toEqual([]);
});

it('keeps the unfilled fixed node on replacement by an equally short array', () => {
  const { at } = mountPublicTree(schema, { focus: ['a'] });
  const second = at('/focus/1');

  at('/focus').setValue(['b']);

  expect(at('/focus').value).toEqual(['b']);
  expect(at('/focus/1') === second).toBe(true);
});

it('renews only the former member when replacing an array with a non-array', () => {
  const { at } = mountPublicTree(schema, { focus: ['a'] });
  const first = at('/focus/0');
  const second = at('/focus/1');

  at('/focus').setValue({ '0': 'x' });

  expect(at('/focus/0') === first).toBe(false);
  expect(at('/focus/1') === second).toBe(true);
});

it('keeps an empty fixed object node and its child on a scalar write', () => {
  const { at } = mountPublicTree(
    {
      type: 'object',
      properties: {
        focus: {
          type: 'array',
          prefixItems: [
            { type: 'object', properties: { a: { type: 'string' } } },
          ],
        },
      },
    },
    {},
  );
  const item = at('/focus/0');
  const child = at('/focus/0/a');

  at('/focus').setValue('zzz');

  expect.soft(at('/focus/0') === item).toBe(true);
  expect(at('/focus/0/a') === child).toBe(true);
});

it('keeps empty fixed nodes on a whole write to the tuple ancestor', () => {
  const { at } = mountPublicTree(
    {
      type: 'object',
      properties: {
        focus: { type: 'object', properties: { t: tuple } },
      },
    },
    { focus: {} },
  );
  const first = at('/focus/t/0');
  const second = at('/focus/t/1');

  at('/focus').setValue({ t: 'q' });

  expect.soft(at('/focus/t/0') === first).toBe(true);
  expect(at('/focus/t/1') === second).toBe(true);
});
