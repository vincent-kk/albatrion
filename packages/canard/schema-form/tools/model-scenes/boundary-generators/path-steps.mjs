/**
 * Print the forms of `path-steps` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/path-steps.mjs`. One address `r` takes several types, each by a piece under a
 * condition of its own, and a rule elsewhere reads a path below it. The type that shows takes the next step, whatever is
 * written first. `pathSteps.test.ts` holds the same matrix with values worked out by hand, also with `0` as a name, which
 * the model does not read in a path.
 *
 * address  the types of `r`, with the path below it, in every order of the pieces
 * place    where the rules stand: beside `r`, in a row, or below definitions that repeat themselves by a row or a property
 */
const N = { type: 'number' };
const object = (properties) => ({ type: 'object', properties });
const list = (items, more = {}) => ({ type: 'array', items, ...more });
const NUMBER = [N, (value) => value];
const LIST = [list(N), (value) => [value]];
const TRIMMED = [list(N, { options: { omitTrailingEmpty: true } }), (value) => [value]];
const TUPLE = [list({ type: 'string' }, { prefixItems: [N] }), (value) => [value]];
/** The model takes no whole object as an input, so one is written by its field. */
const NAME = [object({ a: N }), (value) => ({ a: value }), (value) => [['a'], value]];
const ROWS = [list(object({ a: N })), (value) => [{ a: value }]];
const ADDRESSES = {
  'number or list': ['/0', [NUMBER, LIST]],
  'number or tuple': ['/0', [NUMBER, TUPLE]],
  'object or list': ['/0', [NAME, LIST]],
  'object or list that trims': ['/0', [NAME, TRIMMED]],
  'number or object': ['/a', [NUMBER, NAME]],
  'number, object or list': ['/a', [NUMBER, NAME, LIST]],
  'number or list of objects': ['/0/a', [NUMBER, ROWS]],
};
const permute = (entries) =>
  entries.length < 2
    ? [[...entries]]
    : entries.flatMap((entry, index) => permute(entries.filter((_, at) => at !== index)).map((rest) => [entry, ...rest]));
const rules = (up, path) => ({
  d: { ...N, controls: { derived: `${up}r${path} + 1` } },
  x: { ...N, controls: { active: `${up}r${path} === 3` } },
});
const use = { $ref: '#/$defs/K' };
const next = { ...use, controls: { active: '../more === 1' } };
const X = { x: 1 };
/** Write a value of one type at the address. */
const writeAs = ([, hold, split = (value) => [[], hold(value)]], address, value) => {
  const [rest, written] = split(value);
  return { set: [[...address, ...rest], written] };
};
/** Each place: the climb to the object around `r`, the form, the data, and the way of an input to that object. */
const PLACES = {
  beside: ['../', (own, pieces) => ({ ...object({ k: N, ...own }), ...pieces }), (around) => ({ ...around, ...X }), []],
  row: ['../../../', (own, pieces) => ({ ...object({ k: N, rows: list(object(own)) }), ...pieces }), (around) => ({ ...around, rows: [X] }), []],
  'repeated row': [
    '../../../',
    (own, pieces) => ({ ...object({ k: N, rows: list(use) }), ...pieces, $defs: { K: object({ ...own, rows: list(use) }) } }),
    (around) => ({ ...around, rows: [X] }),
    [],
  ],
  'repeated row of a row': [
    '../../../../../',
    (own, pieces) => ({ ...object({ k: N, rows: list(use) }), ...pieces, $defs: { K: object({ ...own, rows: list(use) }) } }),
    (around) => ({ ...around, rows: [{ rows: [X] }] }),
    [],
  ],
  'repeated property': [
    '../../',
    (own, pieces) => ({ ...object({ k: N, z: use }), ...pieces, $defs: { K: object({ ...own, more: N, next }) } }),
    (around) => ({ ...around, z: X }),
    [],
  ],
  'repeated property of a property': [
    '../../../',
    (own, pieces) => ({ ...object({ k: N, z: use }), ...pieces, $defs: { K: object({ ...own, more: N, next }) } }),
    (around) => ({ ...around, z: { more: 1, next: X } }),
    [],
  ],
  'level above, row': [
    '../../../',
    (own, pieces) => ({ ...object({ rows: list(use) }), $defs: { K: { ...object({ k: N, ...own, rows: list(use) }), ...pieces } } }),
    (around) => ({ rows: [{ ...around, rows: [X] }] }),
    ['rows', 0],
  ],
  'level above, property': [
    '../../',
    (own, pieces) => ({ ...object({ z: use }), $defs: { K: { ...object({ k: N, ...own, more: N, next }), ...pieces } } }),
    (around) => ({ z: { ...around, more: 1, next: X } }),
    ['z'],
  ],
  'from outside into a row': [
    '/rows/0/',
    (own, pieces) => object({ ...own, rows: list({ ...object({ k: N }), ...pieces }) }),
    (around) => ({ ...X, rows: [around] }),
    ['rows', 0],
  ],
  'from outside into a repeated property': [
    '/z/next/',
    (own, pieces) => ({ ...object({ ...own, z: use }), $defs: { K: { ...object({ k: N, more: N, next }), ...pieces } } }),
    (around) => ({ ...X, z: { more: 1, next: around } }),
    ['z', 'next'],
  ],
};
for (const [place, [up, declare, give, at]] of Object.entries(PLACES))
  for (const [address, [path, kinds]] of Object.entries(ADDRESSES))
    for (const order of permute(kinds)) {
      const allOf = order.map((kind) => ({
        controls: { active: `./k === ${kinds.indexOf(kind)}` },
        properties: { r: kind[0] },
      }));
      kinds.forEach((kind, first) => {
        const r = [...at, 'r'];
        const steps = [writeAs(kind, r, 7)];
        kinds.forEach((otherKind, other) => {
          if (other === first) return;
          steps.push(
            { set: [[...at, 'k'], other] },
            writeAs(otherKind, r, 3),
            { set: [[...at, 'k'], first] },
            writeAs(kind, r, 3),
          );
        });
        steps.push({ set: [[...at, 'k'], kinds.length] }, { set: [[...at, 'k'], first] });
        console.log(
          JSON.stringify({
            name: ['path-steps', place, address, order.map((kind) => kinds.indexOf(kind)).join(''), first].join('/'),
            schema: declare(rules(up, path), { allOf }),
            initial: give({ k: first, r: kind[1](3) }),
            steps,
          }),
        );
      });
    }
