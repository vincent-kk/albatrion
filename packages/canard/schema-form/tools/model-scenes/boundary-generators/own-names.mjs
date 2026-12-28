/**
 * Print the forms of `own-name` of the boundary table, one JSON object a line: an object holds the value at the name `s`
 * itself while no field shows there, because a condition is off, a tag names the other branch, or nobody declares the
 * name. A handler or the caller writes at the name, and a field `n` beside it changes. Then the field of the name shows,
 * takes an edit and hides again, and the same writes follow. Run with
 * node tools/model-scenes/boundary-generators/own-names.mjs.
 * The model takes no input at the address of a field that is hidden, so an edit of a hidden list is not among them.
 */
const number = { type: 'number' };
const list = (items) => ({ type: 'array', items });

/** Why the object holds the name itself while its field `kind` is 0. */
const holders = {
  condition: (s) => ({
    allOf: [{ controls: { active: './kind === 1' }, properties: { s } }],
  }),
  // A field that a condition of its own hides keeps its name, so only a write below the object leaves a value there.
  field: (s) => ({
    properties: { s: { ...s, controls: { active: '../kind === 1' } } },
  }),
  tag: (s) => ({
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { ...number, const: 0 } } },
      { properties: { kind: { ...number, const: 1 }, s } },
    ],
  }),
  nobody: () => ({}),
};

/**
 * What the name declares, what it holds, what a handler writes below it, and the edits of the field that shows, which first
 * gets a value with `fill`.
 */
const values = {
  list: {
    schema: list(number),
    held: [3, 4],
    fill: [[], [3, 4]],
    whole: [7, 8, 9],
    below: { row: [[1], 5], end: [[2], 5] },
    edits: {
      push: { push: [[], 6] },
      insert: { insert: [[], 0, 6] },
      remove: { remove: [[], 0] },
      update: { set: [[0], 6] },
      clear: { clear: [[]] },
      replace: { set: [[], [6]] },
    },
  },
  rows: {
    schema: list({ type: 'object', properties: { a: number } }),
    held: [{ a: 3 }, { a: 4, k: 2 }],
    fill: [[], [{ a: 3 }, { a: 4, k: 2 }]],
    whole: [{ a: 7 }],
    below: { field: [[0, 'a'], 5], key: [[1, 'k'], 5] },
    edits: {
      insert: { insert: [[], 0, { a: 6 }] },
      remove: { remove: [[], 0] },
      update: { set: [[0, 'a'], 6] },
    },
  },
  object: {
    schema: { type: 'object', properties: { a: number } },
    held: { a: 3, k: 2 },
    fill: [['a'], 3],
    whole: { a: 7 },
    below: { field: [['a'], 5], key: [['k'], 5] },
    edits: { update: { set: [['a'], 6] } },
  },
  string: {
    schema: { type: 'string' },
    held: 'x',
    fill: [[], 'x'],
    whole: 'y',
    below: {},
    edits: { update: { set: [[], 'z'] }, clear: { delete: [[]] } },
  },
};

/** The object is the root, or the second of two rows. */
const places = {
  root: { base: [], wrap: (object) => object, hold: (object) => object },
  row: {
    base: ['r', 1],
    wrap: (object) => ({ properties: { r: list(object) } }),
    hold: (object) => ({ r: [{ kind: 0, n: 1 }, object] }),
  },
};

const forms = [];
for (const [holder, declare] of Object.entries(holders))
  for (const [title, value] of Object.entries(values))
    for (const [place, { base, wrap, hold }] of Object.entries(places)) {
      const at = (rest) => [...base, ...rest];
      const declared = declare(value.schema);
      const object = {
        type: 'object',
        ...declared,
        properties: { kind: number, n: number, ...declared.properties },
      };
      const placed = wrap(object);
      const writes = {
        whole: [[], value.whole],
        ...value.below,
        clear: [[], undefined],
      };
      const [firstEdit] = Object.keys(value.edits);
      const pairs = [
        ...Object.keys(writes).map((write) => [write, firstEdit]),
        ...(holder === 'nobody'
          ? []
          : Object.keys(value.edits).map((edit) => ['whole', edit])),
      ];
      for (const [write, edit] of new Map(
        pairs.map((pair) => [pair.join(), pair]),
      ).values())
        for (const writer of ['handler', 'caller']) {
          const [names, given] = writes[write];
          // The caller merges below the root and gives a row anew; the other writes have no address that shows.
          if (writer === 'caller' && write !== 'whole') continue;
          for (const start of ['held', 'none', 'shown']) {
            const held = start === 'none' ? {} : { s: value.held };
            const first = {
              kind: start === 'shown' ? 1 : 0,
              n: 1,
              ...held,
            };
            const target = `/${at(['s', ...names]).join('/')}`;
            const isWhole = given && typeof given === 'object';
            const put = (time) =>
              writer === 'handler'
                ? { set: [['h'], time] }
                : base.length === 0
                  ? { merge: { s: value.whole } }
                  : { set: [['r'], hold({ kind: 0, n: 1, s: value.whole }).r] };
            const beside = (n) => ({ set: [at(['n']), n] });
            const turn = (kind) => ({ set: [at(['kind']), kind] });
            const [[verb, [below, ...rest]]] = Object.entries(
              value.edits[edit],
            );
            const change = [
              { set: [at(['s', ...value.fill[0]]), value.fill[1]] },
              { [verb]: [at(['s', ...below]), ...rest] },
            ];
            const ends =
              holder === 'nobody'
                ? []
                : [turn(1), ...change, turn(0), put(2), beside(4), turn(1)];
            const steps = [
              ...(start === 'shown' && holder !== 'nobody'
                ? [...change, turn(0)]
                : []),
              beside(2),
              put(1),
              beside(3),
              ...ends,
            ];
            const entry = {
              [target]:
                given === undefined
                  ? { clear: 1 }
                  : isWhole
                    ? { give: given }
                    : given,
            };
            forms.push({
              name: `own-name/${holder}/${title}/${place}/${write}/${edit}/${writer}/${start}`,
              schema: {
                type: 'object',
                ...placed,
                properties: { ...placed.properties, h: number },
              },
              ...(writer === 'handler'
                ? {
                    inject: {
                      '#/properties/h': [
                        { when: 1, write: entry },
                        { when: 2, write: entry },
                      ],
                    },
                  }
                : {}),
              initial: hold(first),
              steps,
            });
          }
        }
    }
for (const form of forms) console.log(JSON.stringify(form));
