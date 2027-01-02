/**
 * Print the forms of `partners` of the boundary table, one JSON object a line, without the answers of the model:
 * `node partners.mjs`. One declaration of a field names an object or a list beside other types in one list, and another one is its partner.
 *
 * list       the types of the first declaration, which writes no children
 * place      where the two stand: the list on the field and the partner in a piece or a branch, or both in branches of one keyword, or the
 *            list in a branch and the partner in a piece
 * partner    what the other one says: names, rows, one type with or without children, literals, a list of types of its own
 * when       whether it applies always or while `/k` is 1
 * loaded     the value at first
 */
const number = { type: 'number' };
const LISTS = {
  'object, number': ['object', 'number'],
  'list, text': ['array', 'string'],
  'object, list': ['object', 'array'],
  'object, list, number': ['object', 'array', 'number'],
};
const names = { properties: { x: number } };
const rows = { items: number };
const PARTNERS = {
  names,
  rows,
  both: { ...names, ...rows },
  object: { type: 'object', ...names },
  list: { type: 'array', ...rows },
  number,
  text: { type: 'string' },
  literal: { enum: [1, 'a'] },
  'list or text': { type: ['array', 'string'], ...rows },
  'object or number': { type: ['object', 'number'], ...names },
};
const PLACES = {
  'field and allOf': (list, partner) => ({ ...list, allOf: [partner] }),
  'field and anyOf': (list, partner) => ({ ...list, anyOf: [partner] }),
  'field and oneOf': (list, partner) => ({ ...list, oneOf: [partner] }),
  anyOf: (list, partner) => ({ anyOf: [list, partner] }),
  oneOf: (list, partner) => ({ oneOf: [partner, list] }),
  'anyOf and allOf': (list, partner) => ({ anyOf: [list], allOf: [partner] }),
};
const VALUES = { object: { x: 5 }, list: [5], number: 1 };
const TURNS = [[5, 6], { x: 7, z: 1 }, 2, 'a', null].map((p) => ({ merge: { p } }));
const SWITCH = [{ set: ['k', 1] }, { set: ['k', 0] }];

for (const [listed, types] of Object.entries(LISTS))
  for (const [place, lay] of Object.entries(PLACES))
    for (const [partner, declaration] of Object.entries(PARTNERS))
      for (const when of ['always', 'while'])
        for (const [loaded, p] of Object.entries(VALUES))
          for (const k of when === 'while' ? [0, 1] : [0])
            console.log(
              JSON.stringify({
                name: ['partners', listed, place, partner, when + (k ? ' on' : ''), loaded].join('/'),
                schema: {
                  type: 'object',
                  properties: {
                    k: number,
                    p: lay(
                      { type: types },
                      when === 'while'
                        ? { ...declaration, controls: { active: '/k === 1' } }
                        : declaration,
                    ),
                  },
                },
                initial: { k, p },
                steps: when === 'while' ? [...SWITCH, ...TURNS.flatMap((turn) => [turn, ...SWITCH])] : TURNS,
              }),
            );
