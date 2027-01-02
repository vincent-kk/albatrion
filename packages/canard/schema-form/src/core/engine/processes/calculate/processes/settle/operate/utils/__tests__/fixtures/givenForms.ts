import type { Form } from './stoppedForms';

const NUMBER = { type: 'number' };
const TEXT = { type: 'string' };
const active = (condition: string) => ({ controls: { active: condition } });
const list = (items: object, more?: object) => ({
  type: 'array',
  items,
  ...more,
});
const object = (properties: object, more?: object) => ({
  type: 'object',
  properties,
  ...more,
});
const form = (properties: object, more?: object) =>
  object({ on: NUMBER, s: NUMBER, k: NUMBER, ...properties }, more);
/** Two pieces that give `c` one declaration while `on` is 1 and another before. */
const turning = (before: object, after: object) => ({
  allOf: [
    { ...active('/on !== 1'), properties: { c: before } },
    { ...active('/on === 1'), properties: { c: after } },
  ],
});
/** The handler of `s` writes once `s` is 1. */
const handler = (write: Readonly<Record<string, unknown>>) =>
  ({ '#/properties/s': [{ when: 1, write }] }) as Form['inject'];
const late = { ...NUMBER, ...active('/k === 2') };
const show = { merge: { s: 1, on: 1 } };

/** The smallest form of each way in which what a rule gives meets what a hidden place keeps. */
export const GIVEN_FORMS: Record<string, Form> = {
  'a list that appears while a handler gives it': {
    schema: form({ c: { ...list(list(NUMBER)), ...active('/on === 1') } }),
    inject: handler({ '/c': { give: [[7]] } }),
    initial: { on: 0, c: [[1]] },
    steps: [show],
  },
  'a list that appears below a list given anew': {
    schema: form({
      b: list(
        object({
          l: {
            ...list(object({ a: NUMBER, h: late })),
            ...active('/on === 1'),
          },
        }),
      ),
    }),
    inject: handler({ '/b': { give: [{ l: [{ a: 7, h: 8 }] }] } }),
    initial: { on: 0, b: [{ l: [{ a: 1, h: 2 }] }] },
    steps: [show, { set: ['k', 2] }],
  },
  'a row left from before its list had a value': {
    schema: form(
      {},
      {
        allOf: [
          {
            ...active('/on === 1'),
            properties: { c: list(list({ ...NUMBER, ...active('/k !== 1') })) },
          },
        ],
      },
    ),
    inject: handler({ '/c': { give: [[7]] } }),
    initial: { on: 0, k: 1, c: [[1]] },
    steps: [show, { set: ['k', 0] }],
  },
  'a list given the value its place showed': {
    schema: form({}, turning(NUMBER, list(NUMBER))),
    inject: handler({ '/c': { give: [1] } }),
    initial: { on: 0, c: [1] },
    steps: [show, { set: ['on', 0] }, { set: ['on', 1] }],
  },
  'a key written inside a row that waits': {
    schema: form({}, turning(NUMBER, list(object({ a: NUMBER, b: NUMBER })))),
    inject: handler({ '/c/0/x': 7 }),
    initial: { on: 0, c: [{ a: 1, b: 2 }] },
    steps: [show],
  },
  'a row that appears together with the list a handler proposed': {
    schema: form({}, turning(NUMBER, list(list({ ...NUMBER, default: 3 })))),
    inject: handler({ '/c/0': { give: [7, 8] } }),
    initial: { on: 0, c: [[1]] },
    steps: [show],
  },
  'a hidden list whose rows a piece gives another type': {
    schema: form(
      { c: { ...list(object({ p: TEXT })), ...active('/on !== 1') } },
      {
        allOf: [{ ...active('/on === 1'), properties: { c: { items: TEXT } } }],
      },
    ),
    initial: { on: 1, c: [{ p: 'x' }] },
    steps: [{ set: ['on', 0] }, { merge: { on: 1, c: [{ p: 'y' }] } }],
  },
  'a handler whose field loses its formula': {
    schema: form(
      { c: list(object({ p: NUMBER })) },
      {
        allOf: [
          {
            ...active('/on === 1'),
            properties: {
              c: {
                prefixItems: [
                  object({
                    p: { ...NUMBER, controls: { derived: '/on + 6' } },
                  }),
                ],
              },
            },
          },
        ],
      },
    ),
    inject: {
      '#/properties/c/items/properties/p': [{ when: 7, write: { '/k': 6 } }],
    } as Form['inject'],
    initial: { on: 1, c: [{ p: 7 }, { p: 7 }] },
    steps: [{ set: ['on', 0] }, { set: ['k', 1] }, { remove: ['c', 0] }],
  },
  'an empty text that leaves with the setting that shows it': {
    schema: form(
      {
        seen: { ...TEXT, controls: { derived: 'JSON.stringify(/o)' } },
        o: object({ a: NUMBER }),
      },
      {
        allOf: [
          {
            ...active('/on !== 1'),
            properties: {
              o: object({ v: { ...TEXT, options: { omitEmpty: false } } }),
            },
          },
        ],
      },
    ),
    initial: { on: 0, o: { a: 1, v: '' } },
    steps: [{ set: ['on', 1] }],
  },
  'a name in a new row whose field stays hidden': {
    schema: form({
      c: list(
        object(
          { a: NUMBER },
          {
            allOf: [{ ...active('/on === 1'), properties: { u: late } }],
          },
        ),
      ),
    }),
    inject: handler({ '/c': { give: [{ a: 1, u: 5 }] } }),
    initial: { on: 1, c: [] },
    steps: [{ set: ['s', 1] }, { set: ['k', 2] }],
  },
  'a value no type reads below an object a handler gives': {
    schema: form({
      c: object(
        { k: NUMBER },
        {
          allOf: [
            { ...active('./k === 1'), properties: { q: NUMBER } },
            { ...active('./k === 2'), properties: { q: list(NUMBER) } },
          ],
        },
      ),
    }),
    inject: handler({ '/c': { give: { k: 2 } } }),
    initial: { c: { k: 2, q: 5 } },
    steps: [{ set: ['s', 1] }, { set: [['c', 'k'], 1] }],
  },
};
