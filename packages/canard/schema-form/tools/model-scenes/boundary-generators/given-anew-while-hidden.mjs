/**
 * Print the forms of the origin `given-anew-while-hidden`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/given-anew-while-hidden.mjs`. The own condition of a field hides an object. In one
 * wave the field shows, and the handlers first end that object and then give the address another one, which has no part in it. Where
 * the field shows beside another type, it cannot read what it kept, so the names keep what the new object gave them, or
 * nothing. Every combination of the axes is here.
 *
 * beside    what applies beside the object as the field shows: a text, a number, or an object of any names
 * kept      the names of the object that was hidden
 * ended     what the first write puts in its place
 * given     what the second write gives: a name that was kept, one that was not, a key without a field, or a whole object
 * handlers  one handler gives both entries, or two handlers of the wave give one each
 * place     where the field is: at the root or in a row
 */
const N = { type: 'number' };
const O = (properties, more) => ({ type: 'object', properties, ...more });
const at = (name, value) => ({ controls: { active: `/${name} === ${value}` } });

const BESIDE = { text: { type: 'string' }, number: N, object: { type: 'object' } };
const KEPT = { 'one name': { z: 2 }, 'two names': { x: 1, z: 2 } };
const ENDED = { null: { give: null }, nothing: { clear: 1 }, number: 5, list: { give: [4] } };
const GIVEN = {
  'a kept name': (path) => ({ [`${path}/z`]: 9 }),
  'another name': (path) => ({ [`${path}/x`]: 9 }),
  'a key': (path) => ({ [`${path}/k`]: 9 }),
  'a whole object': (path) => ({ [path]: { give: { z: 9 } } }),
};
const PLACES = {
  root: [(pieces) => ({ allOf: pieces }), (p) => ({ p }), '/p'],
  row: [
    (pieces) => ({ properties: { r: { type: 'array', items: { type: 'object', allOf: pieces } } } }),
    (p) => ({ r: [{ p }] }),
    '/r/0/p',
  ],
};
const STEPS = [
  { merge: { open: 1, end: 1, give: 1 } },
  { set: ['c', 0] },
  { set: ['a', 1] },
  { set: ['a', 0] },
];

for (const [beside, type] of Object.entries(BESIDE))
  for (const [kept, value] of Object.entries(KEPT))
    for (const [ended, first] of Object.entries(ENDED))
      for (const [given, second] of Object.entries(GIVEN))
        for (const handlers of ['one handler', 'two handlers'])
          for (const [place, [declare, hold, path]] of Object.entries(PLACES)) {
            const isOne = handlers === 'one handler';
            // One return has one entry for an address.
            if (isOne && given === 'a whole object') continue;
            const around = declare([
              { properties: { p: { properties: { x: N, z: N }, ...at('a', 0) } } },
              { properties: { p: type }, ...at('c', 1) },
            ]);
            const end = { [path]: first };
            const form = {
              name: ['given-anew-while-hidden', beside, kept, ended, given, handlers, place].join('/'),
              schema: O({ a: N, c: N, open: N, end: N, give: N, ...around.properties }, { allOf: around.allOf }),
              initial: { a: 1, c: 0, ...hold(value) },
              steps: STEPS,
              inject: {
                '#/properties/open': [{ when: 1, write: { '/a': 0, '/c': 1 } }],
                '#/properties/end': [{ when: 1, write: isOne ? { ...end, ...second(path) } : end }],
                ...(!isOne && { '#/properties/give': [{ when: 1, write: second(path) }] }),
              },
            };
            console.log(JSON.stringify(form));
          }
