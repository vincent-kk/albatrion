/**
 * Print the forms of `whole-targets` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/whole-targets.mjs`. Nothing is drawn.
 *
 * A handler writes below a field. Where no type applies to the field, it takes names whatever its layout is, and an object or a
 * list it shows whole is edited in place. An input that brings the value with it protects what it brought. The names list when
 * the handler runs, the field, what it holds, the target, and what is written; `missing` tells the inputs that report an entry
 * without a place.
 */
import { lacksPlace } from '../lacks-place.mjs';

const NUMBER = { type: 'number' };
const FIELDS = {
  numbers: { enum: [1, 2] },
  'typed under a condition': { allOf: [{ ...NUMBER, controls: { active: '../a === 1' } }] },
  object: { properties: { x: NUMBER } },
  list: { items: NUMBER },
  tuple: { prefixItems: [NUMBER] },
  number: NUMBER,
  'typed object': { type: 'object', properties: { x: NUMBER } },
};
const HELD = { object: { x: 3 }, nested: { x: { q: 0 } }, list: [4], text: 'abc', null: null, number: 1 };
const TARGETS = { name: '/x', 'other name': '/y', deep: '/x/q', position: '/0' };
const WRITTEN = { value: 5, object: { give: { z: 1 } }, clear: { clear: 1 } };

/** When the handler of `k` runs: the form around the field, the inputs, and which of them runs it. */
const object = (p) => ({ type: 'object', properties: { a: NUMBER, k: NUMBER, p } });
const appearing = (p) => object({ ...p, controls: { active: '../k === 1' } });
const WAYS = {
  'after the load': (p, value) => ({
    schema: object(p),
    initial: { a: 0, k: 0, p: value },
    steps: [{ set: [['k'], 1] }, { set: [['a'], 1] }, { set: [['a'], 0] }],
    ran: 1,
  }),
  'with the load': (p, value) => ({ schema: object(p), initial: { a: 0, k: 1, p: value }, steps: [{ set: [['a'], 1] }], ran: 0 }),
  'with a merge': (p, value) => ({ schema: object(p), initial: { a: 0, k: 0 }, steps: [{ merge: { k: 1, p: value } }], ran: 1 }),
  'with a row': (p, value) => ({
    schema: { type: 'object', properties: { a: NUMBER, r: { type: 'array', items: object(p) } } },
    initial: { a: 0, r: [] },
    steps: [{ push: ['r', { a: 0, k: 1, p: value }] }],
    ran: 1,
    at: '/r/items',
    from: '..',
  }),
  'as it appears': (p, value) => ({ schema: appearing(p), initial: { a: 0, k: 0, p: value }, steps: [{ set: [['k'], 1] }], ran: 1 }),
  'as it appears with its value': (p, value) => ({
    schema: appearing(p),
    initial: { a: 0, k: 0 },
    steps: [{ merge: { k: 1, p: value } }],
    ran: 1,
  }),
};

for (const [way, build] of Object.entries(WAYS))
  for (const [field, p] of Object.entries(FIELDS))
    for (const [held, value] of Object.entries(HELD))
      for (const [target, below] of Object.entries(TARGETS))
        for (const [written, write] of Object.entries(WRITTEN)) {
          const { schema, initial, steps, ran, at = '', from = '' } = build(p, value);
          // No type applies in a piece while `a` is 0, and only a type tells what a name is.
          const isLacking = lacksPlace({ type: 'object', properties: { p } }, { p: value }, [{ ['/p' + below]: write }]);
          console.log(
            JSON.stringify({
              name: `whole-targets/${way}/${field}/${held}/${target}/${written}`,
              schema,
              inject: { [`#${at && '/properties' + at}/properties/k`]: [{ when: 1, write: { [`${from}/p${below}`]: write } }] },
              initial,
              steps,
              missing: isLacking ? [ran] : [],
            }),
          );
        }
