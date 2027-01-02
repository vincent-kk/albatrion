/**
 * Print the forms of `null-by-intersection` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/null-by-intersection.mjs`. Nothing is drawn.
 *
 * Several declarations bring one field and not all of them take null. Null is a value of the field only where every declaration
 * that applies takes it, whichever is written first and however it is spelled. The names list where the field stands, what
 * brings the declarations, how they are spelled, and their types in the order they are written. The first forms bring them by
 * pieces around the field, those below `inside` by pieces of the field itself.
 */
const NUMBER = { type: 'number' };
const OBJECT = { type: 'object', properties: { u: NUMBER } };
const LIST = { type: 'array', items: NUMBER };
const orNull = (schema) => ({ ...schema, type: [schema.type, 'null'] });

/** A value that is not null, and the schemas by the letters of the names; a small letter takes null as well. */
const TYPES = {
  object: [{}, { O: OBJECT, o: orNull(OBJECT) }, ['Oo', 'oO', 'oo', 'Ooo', 'oOo', 'ooO']],
  number: [5, { N: NUMBER, n: orNull(NUMBER), z: { type: 'null' } }, ['Nn', 'nN', 'nn', 'nz', 'zn', 'Nnn', 'nNn', 'nnN']],
  list: [[1], { L: LIST, l: orNull(LIST) }, ['Ll', 'lL', 'll']],
};
/** Where the field stands: what declares it, its address, and the value of the form around its own. */
const PLACES = {
  property: [(p) => ({ p }), ['p'], (p) => ({ p })],
  row: [(p) => ({ r: { type: 'array', items: p } }), ['r', 0], (p) => ({ r: [p] })],
  tuple: [(p) => ({ r: { type: 'array', prefixItems: [p] } }), ['r', 0], (p) => ({ r: [p] })],
  'recursive property': [undefined, ['p', 'n'], (n) => ({ p: { u: 1, n } })],
  'recursive row': [undefined, ['p', 'n', 0], (n) => ({ p: { n: [n] } })],
};
/** How a definition repeats itself; its fields end, a property by a condition and a row by the length of its list. */
const RECURSIONS = {
  'recursive property': (own) => ({ ...own, controls: { active: '../u === 1' } }),
  'recursive row': (own) => ({ type: 'array', items: own }),
};
const SPELLINGS = {
  inline: (schema) => schema,
  reference: (schema, define) => define(schema),
  'beside a title': (schema, define, name) => ({ ...define(schema), title: name }),
};
const when = (n) => ({ controls: { active: `/a === ${n}` } });
/** What brings the declarations: the pieces of the form, each from the properties of one declaration. */
const HOLDERS = {
  allOf: (pieces) => ({ allOf: pieces }),
  oneOf: (pieces) => ({ oneOf: pieces }),
  anyOf: (pieces) => ({ anyOf: pieces }),
  'own and allOf': ([own, ...pieces]) => ({ ...own, allOf: pieces }),
  'own and oneOf': ([own, ...pieces]) => ({ ...own, oneOf: pieces }),
  'conditional allOf': (pieces) => ({ allOf: pieces.map((piece, index) => ({ ...piece, ...(index && when(index)) })) }),
  'conditional oneOf': ([own, ...pieces]) => ({
    ...own,
    oneOf: pieces.map((piece, index) => ({ ...piece, ...when(index + 1) })),
  }),
};

for (const [place, [declare, address, fill]] of Object.entries(PLACES))
  for (const [holder, hold] of Object.entries(HOLDERS))
    for (const [spelling, write] of Object.entries(SPELLINGS))
      for (const [kind, [value, schemas, orders]] of Object.entries(TYPES)) {
        const repeat = RECURSIONS[place];
        // A recursion repeats an object, and only a reference spells it.
        if (repeat && (kind !== 'object' || spelling === 'inline')) continue;
        for (const order of orders) {
          const $defs = {};
          const pieces = [...order].map((letter, index) => {
            const define = (schema) => {
              // Two equal letters are two definitions, so that nothing makes one declaration of them.
              const key = `${letter}${index}`;
              const own = { $ref: `#/$defs/${key}` };
              $defs[key] = repeat ? { ...schema, properties: { ...schema.properties, n: repeat(own) } } : schema;
              return own;
            };
            const field = write(schemas[letter], define, `${letter}${index}`);
            return { properties: repeat ? { p: field } : declare(field) };
          });
          const { properties, ...rest } = hold(pieces);
          const set = (to) => ({ set: [address, to] });
          const turn = (a) => ({ set: [['a'], a] });
          const whole = (a, to) => ({ overwrite: { a, ...fill(to) } });
          const turns = holder.startsWith('conditional') ? [...order].map((_, index) => index) : [0];
          const on = Math.min(1, turns.length - 1);
          console.log(
            JSON.stringify({
              name: `null-by-intersection/${place}/${holder}/${spelling}/${order}`,
              schema: { type: 'object', properties: { a: NUMBER, ...properties }, ...rest, $defs },
              initial: { a: 0, ...fill(value) },
              steps: [
                set(null),
                ...(on ? [...turns.slice(1), 0].map(turn) : []),
                whole(on, value),
                set(null),
                whole(on, null),
                whole(0, null),
                whole(0, value),
              ],
            }),
          );
        }
      }

const BOTH = { type: ['number', 'string'] };
const INNER_TYPES = {
  ...TYPES,
  union: [5, { U: BOTH, u: { type: [...BOTH.type, 'null'] } }, ['Uu', 'uU']],
};
const tuple = (extra) => ({ type: 'array', prefixItems: [NUMBER], ...extra });
const INNER_PLACES = {
  property: PLACES.property,
  row: PLACES.row,
  'second place': [(p) => ({ r: { type: 'array', prefixItems: [NUMBER, p] } }), ['r', 1], (p) => ({ r: [1, p] })],
  'row after a tuple': [(p) => ({ r: tuple({ items: p }) }), ['r', 1], (p) => ({ r: [1, p] })],
  'row in a row': [(p) => ({ r: { type: 'array', items: { type: 'array', items: p } } }), ['r', 0, 0], (p) => ({ r: [[p]] })],
};
const under = (name) => ({ controls: { active: `/${name} === 1` } });
/** What a field makes of two declarations. */
const INNER_HOLDERS = {
  'two of allOf': (x, y) => ({ allOf: [x, y] }),
  'two of oneOf': (x, y) => ({ oneOf: [x, y] }),
  'own and allOf': (x, y) => ({ allOf: [y], ...x }),
  'own and oneOf': (x, y) => ({ oneOf: [y], ...x }),
  'own and anyOf': (x, y) => ({ anyOf: [y], ...x }),
  'two conditions': (x, y) => ({ allOf: [{ ...x, ...under('a') }, { ...y, ...under('b') }] }),
  'condition beside oneOf': (x, y) => ({ allOf: [{ ...x, ...under('a') }], oneOf: [y] }),
};

for (const [place, [declare, address, fill]] of Object.entries(INNER_PLACES))
  for (const [holder, hold] of Object.entries(INNER_HOLDERS))
    for (const spelling of ['inline', 'beside a title'])
      for (const [value, schemas, orders] of Object.values(INNER_TYPES))
        for (const order of orders.filter(({ length }) => length === 2)) {
          const $defs = {};
          const define = (key) => (schema) => {
            $defs[key] = schema;
            return { $ref: `#/$defs/${key}` };
          };
          const [x, y] = [...order].map((letter, index) =>
            SPELLINGS[spelling](schemas[letter], define(`${letter}${index}`), `${letter}${index}`),
          );
          const set = { set: [address, null] };
          const turn = (name, to) => ({ set: [[name], to] });
          const whole = (a, b, to) => ({ overwrite: { a, b, ...fill(to) } });
          console.log(
            JSON.stringify({
              name: `null-by-intersection/inside/${place}/${holder}/${spelling}/${order}`,
              schema: { type: 'object', properties: { a: NUMBER, b: NUMBER, ...declare(hold(x, y)) }, $defs },
              initial: { a: 0, b: 0, ...fill(value) },
              steps: [
                set,
                turn('a', 1),
                turn('b', 1),
                turn('a', 0),
                turn('b', 0),
                whole(1, 0, value),
                set,
                whole(1, 1, null),
                whole(0, 0, value),
              ],
            }),
          );
        }
