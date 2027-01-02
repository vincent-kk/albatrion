/**
 * Print the forms of `untyped-containers` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/untyped-containers.mjs`. Nothing is drawn.
 *
 * A field is laid out as an object or a list, and no type applies to it at times. It then shows a text, a number or the other
 * container whole, and none of its own fields. The names list where the field stands, how its layout is stated, and the layout.
 * Every form opens with a text while no type applies, or with a fitting container while the condition holds, takes each value with
 * the condition off and on, writes below it, and merges into the object around it. Containers of one length or with the same names
 * follow each other, so that a value held whole is told from the one before it by its content.
 */
const NUMBER = { type: 'number' };
const LAYOUTS = {
  object: ['object', { properties: { m: { ...NUMBER, default: 1 }, n: NUMBER } }, [{ m: 3 }, { x: 9 }, {}]],
  'object with a condition': ['object', { properties: { m: NUMBER, n: { ...NUMBER, default: 2, controls: { active: './m === 3' } } } }, [{ m: 3 }, {}]],
  'nested objects': ['object', { properties: { m: { type: 'object', properties: { k: { ...NUMBER, default: 4 } } } } }, [{ m: { k: 3 } }, { m: null }]],
  list: ['array', { items: { ...NUMBER, default: 7 } }, [[4], [], [null]]],
  'list of objects': ['array', { items: { type: 'object', properties: { m: { ...NUMBER, default: 1 } } } }, [[{ m: 3 }], [{}]]],
  tuple: ['array', { prefixItems: [{ ...NUMBER, default: 7 }, NUMBER] }, [[4], [4, 5, 6]]],
};
/** How the layout is stated: `own` gives what the field says, `around` what pieces of the object around it add. */
const STATEMENTS = {
  'without a type': (type, layout) => ({ own: layout }),
  'a type under a condition': (type, layout, when) => ({ own: { ...layout, allOf: [when({ type })] } }),
  'null under a condition': (type, layout, when) => ({ own: { ...layout, allOf: [when({ type: [type, 'null'] })] } }),
  'in a piece': (type, layout, when) => ({ own: { allOf: [when({ type, ...layout })] } }),
  'in a branch of anyOf': (type, layout, when) => ({ own: { anyOf: [when({ type, ...layout })] } }),
  'around the field': (type, layout, when) => ({ own: { title: 'p' }, around: when({ type, ...layout }) }),
};
const OTHERS = ['abc', '5', 5, '', 0, true, null];
/** Containers of the other kind, each alike the one before it in its length or its names. */
const SERIES = {
  object: [[4], [5], [{ q: 1 }], [{ q: 2 }], []],
  array: [{ x: 3 }, { x: 4 }, { x: { q: 1 } }, { x: { q: 2 } }, {}],
};

/** Where the field stands: what holds it, its address, what fills it, and the path to `a` from a piece of it. */
const PLACES = {
  field: [(own, around) => ({ properties: { p: own }, ...(around && { allOf: [around('p')] }) }), ['p'], (p) => ({ p })],
  row: [(own, around) => ({ properties: { r: { type: 'array', items: own } }, ...(around && { allOf: [{ properties: { r: { type: 'array', items: around() } } }] }) }), ['r', 0], (p) => ({ r: [p] })],
  'below an object': [
    (own, around) => ({ properties: { o: { type: 'object', properties: { p: own }, ...(around && { allOf: [around('p')] }) } } }),
    ['o', 'p'],
    (p) => ({ o: { p } }),
  ],
};

for (const [place, [declare, address, fill]] of Object.entries(PLACES))
  for (const [stated, state] of Object.entries(STATEMENTS))
    for (const [layout, [type, keywords, fitting]] of Object.entries(LAYOUTS)) {
      const when = (piece) => ({ ...piece, controls: { active: '/a === 1' } });
      const { own, around } = state(type, keywords, when);
      const { controls, ...piece } = around ?? {};
      const held = around && ((name) => (name ? { properties: { [name]: piece }, controls } : { ...piece, controls }));
      const { properties, ...rest } = declare(own, held);
      const set = (value) => ({ set: [address, value] });
      const turn = (a) => ({ set: [['a'], a] });
      const below = type === 'object' ? [...address, 'n'] : [...address, 0];
      const other = type === 'object' ? [4] : { x: 3 };
      const steps = [...OTHERS, other, ...fitting].flatMap((value) => [turn(0), set(value), turn(1), turn(0), { set: [below, 8] }]);
      for (const [opening, initial] of Object.entries({ off: { a: 0, ...fill('abc') }, on: { a: 1, ...fill(fitting[0]) }, 'on with another value': { a: 1, ...fill(other) } })) console.log(
        JSON.stringify({
          name: `untyped-containers/${place}/${stated}/${layout}/${opening}`,
          schema: { type: 'object', properties: { a: NUMBER, ...properties }, ...rest },
          initial,
          steps: [
            turn(0),
            turn(1),
            ...steps,
            { overwrite: { a: 1, ...fill('abc') } },
            { overwrite: { a: 0, ...fill(5) } },
            { merge: fill(type === 'object' ? { n: 6 } : [6]) },
            set('abc'),
            { merge: { a: 1, ...fill(fitting[0]) } },
            { merge: { a: 0, ...fill(other) } },
            turn(0),
            ...SERIES[type].map(set),
            ...SERIES[type].map((value) => ({ merge: fill(value) })),
            { delete: [address] },
          ],
        }),
      );
    }
