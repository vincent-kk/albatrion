/**
 * Print the forms of `whole-targets` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/whole-targets.mjs`. Nothing is drawn.
 *
 * A handler writes below a field. Where no type applies to the field, it takes names whatever its layout is, and an object or a
 * list it shows whole is edited in place. The names list the field, what it holds, the target, and what is written; `missing` tells
 * whether the input reports an entry without a place.
 */
import { lacksPlace } from '../lacks-place.mjs';

const NUMBER = { type: 'number' };
const FIELDS = {
  numbers: { enum: [1, 2] },
  'typed under a condition': { allOf: [{ ...NUMBER, controls: { active: '../a === 1' } }] },
  number: NUMBER,
  'typed object': { type: 'object', properties: { x: NUMBER } },
};
/** The fields to which no type applies while `a` is 0. */
const UNTYPED = ['numbers', 'typed under a condition'];
const HELD = { object: { x: 3 }, nested: { x: { q: 0 } }, list: [4], text: 'abc', null: null, number: 1 };
const TARGETS = { name: '/p/x', 'other name': '/p/y', deep: '/p/x/q', position: '/p/0' };
const WRITTEN = { value: 5, object: { give: { z: 1 } }, clear: { clear: 1 } };

for (const [field, p] of Object.entries(FIELDS))
  for (const [held, value] of Object.entries(HELD))
    for (const [target, to] of Object.entries(TARGETS))
      for (const [written, write] of Object.entries(WRITTEN)) {
        const applied = { type: 'object', properties: { p: UNTYPED.includes(field) ? {} : p } };
        const isLacking = lacksPlace(applied, { p: value }, [{ [to]: write }]);
        console.log(
          JSON.stringify({
            name: `whole-targets/${field}/${held}/${target}/${written}`,
            schema: { type: 'object', properties: { a: NUMBER, k: NUMBER, p } },
            inject: { '#/properties/k': [{ when: 1, write: { [to]: write } }] },
            initial: { a: 0, k: 0, p: value },
            steps: [{ set: [['k'], 1] }, { set: [['a'], 1] }, { set: [['a'], 0] }],
            missing: isLacking ? [1] : [],
          }),
        );
      }
