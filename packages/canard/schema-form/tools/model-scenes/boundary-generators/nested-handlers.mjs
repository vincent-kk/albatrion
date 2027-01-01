/**
 * Print the forms of the origin `nested-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/nested-handlers.mjs [random <first seed> <count>]`. Handlers stand on a container and
 * on a container in it, or on the form itself, and write the same place or into each other. Names:
 * `<shape>/<order>/<effect>/<change>`.
 *
 * shape   what lies in what: object, list and form around object, list and row
 * order   where the two handlers are declared: plain, inner first (the outer one by a later piece), outer last, both in one piece
 * effect  same (one place, the last writer shows), down (the outer writes into the inner), up (the inner writes into the outer),
 *         across (each writes into the other), clears (the outer clears the inner), whole (the outer gives the inner whole),
 *         self (each writes into itself)
 * change  the leaf, a field beside the inner container, both in one input, the inner container whole
 */
import { NUMBER, fired, list, object, print, run } from '../reader-forms.mjs';

const ORIGIN = 'nested-handlers';
const INNER = object({ v: NUMBER, m: NUMBER });
/** Each shape: the outer declaration, the way to the inner one, a value, the addresses and what the inputs do. */
const SHAPES = {
  'object in object': {
    outer: (inner) => object({ w: NUMBER, i: inner }),
    inner: INNER,
    way: ['properties', 'i'],
    to: ['i'],
    leaf: ['v'],
    beside: ['w'],
    value: { w: 1, i: { v: 1 } },
    whole: { v: 7 },
  },
  'list in object': {
    outer: (inner) => object({ w: NUMBER, i: inner }),
    inner: list(NUMBER),
    way: ['properties', 'i'],
    to: ['i'],
    leaf: [0],
    beside: ['w'],
    value: { w: 1, i: [1, 2] },
    whole: [7],
  },
  'row in list': {
    outer: (inner) => list(inner),
    inner: INNER,
    way: ['items'],
    to: [0],
    leaf: ['v'],
    beside: [1, 'v'],
    value: [{ v: 1 }, { v: 2 }],
    whole: { v: 7 },
  },
  'list in list': {
    outer: (inner) => list(inner),
    inner: list(NUMBER),
    way: ['items'],
    to: [0],
    leaf: [0],
    beside: [1, 0],
    value: [[1, 2], [3]],
    whole: [7],
  },
};
const ORDERS = [
  'plain',
  'outer in a piece',
  'inner in a piece',
  'both in pieces',
];

function printShapes() {
  for (const [
    shape,
    { outer, inner, way, to, leaf, beside, value, whole },
  ] of Object.entries(SHAPES))
    for (const isForm of [false, true]) {
      if (isForm && !shape.endsWith('in object')) continue;
      const base = isForm ? [] : ['p'];
      const at = (path) => '/' + [...base, ...path].join('/');
      const own = outer(inner);
      const properties = isForm ? own.properties : { p: own };
      const schema = object({ out: NUMBER, ...properties });
      const nest = (path, declaration) =>
        path.reduceRight(
          (built, name) =>
            name === 'items'
              ? { type: 'array', items: built }
              : name === 'properties'
                ? { properties: built }
                : { [name]: built },
          declaration,
        );
      const outerWay = isForm ? [] : ['properties', 'p'];
      const point = (path) => ['#', ...path].join('/');
      const pieces = {
        outer: nest(outerWay, { type: own.type }),
        inner: nest([...outerWay, ...way], { type: inner.type }),
      };
      for (const order of ORDERS) {
        const isPiece = {
          outer: order === 'outer in a piece' || order === 'both in pieces',
          inner: order === 'inner in a piece' || order === 'both in pieces',
        };
        if (isForm && isPiece.outer) continue;
        const allOf = ['inner', 'outer'].filter((which) => isPiece[which]);
        const pointerOf = (which, path) =>
          point(
            isPiece[which] ? ['allOf', allOf.indexOf(which), ...path] : path,
          );
        const outerPointer = pointerOf('outer', outerWay);
        const innerPointer = pointerOf('inner', [...outerWay, ...way]);
        const see = isForm ? {} : { '/see': { seen: 1 } };
        const effects = {
          same: [
            { '/out': 1, ...see },
            { '/out': 2, '/saw': { seen: 1 } },
          ],
          down: [
            { '/out': 1, [at([...to, ...leaf])]: 8 },
            { '/saw': { seen: 1 } },
          ],
          up: [{ '/out': 1, ...see }, { [at(beside)]: 8 }],
          across: [
            { [at([...to, ...leaf])]: 8, ...see },
            { [at(beside)]: 9, '/saw': { seen: 1 } },
          ],
          clears: [
            { '/out': 1, [at(to)]: { clear: 1 } },
            { '/saw': { seen: 1 } },
          ],
          whole: [
            { '/out': 1, [at(to)]: { give: whole } },
            { '/out': 2, '/saw': { seen: 1 } },
          ],
          self: [
            { [at(beside)]: 9, '/out': 1 },
            { [at([...to, ...leaf])]: 8, '/out': 2 },
          ],
        };
        const wrap = (given) => (isForm ? given : { p: given });
        const changes = {
          leaf: [{ set: [[...base, ...to, ...leaf], 5] }],
          beside: [{ set: [[...base, ...beside], 5] }],
          'both at once': Array.isArray(value)
            ? [
                {
                  set: [
                    base,
                    Array.isArray(whole) ? [[5], [6]] : [{ v: 5 }, { v: 6 }],
                  ],
                },
              ]
            : [
                {
                  merge: wrap({
                    w: 5,
                    i: Array.isArray(whole) ? [5, 6] : { v: 5 },
                  }),
                },
              ],
          'the inner whole': [
            {
              merge: wrap(
                Array.isArray(value) ? [whole, value[1]] : { i: whole },
              ),
            },
            { delete: [[...base, ...to]] },
          ],
        };
        for (const [effect, [ofOuter, ofInner]] of Object.entries(effects))
          for (const [change, steps] of Object.entries(changes))
            print(
              `${ORIGIN}/${isForm ? shape.replace(/object$/, 'form') : shape}/${order}/${effect}/${change}`,
              {
                schema: {
                  ...schema,
                  ...(allOf.length && {
                    allOf: allOf.map((which) => pieces[which]),
                  }),
                },
                inject: {
                  [outerPointer]: [{ write: ofOuter }],
                  [innerPointer]: [{ write: ofInner }],
                },
                initial: wrap(value),
                steps: fired(steps),
              },
            );
      }
    }
}

/** Three levels of objects and lists, some of them by a reference. */
function drawSchema({ chance, pick }) {
  const level = (depth) => {
    if (depth > 2) return pick([NUMBER, { type: ['string', 'null'] }]);
    return pick([
      () => object({ v: NUMBER, i: level(depth + 1) }),
      () => list(level(depth + 1)),
      () => object({ v: NUMBER, i: level(depth + 1), j: level(depth + 1) }),
    ])();
  };
  const isShared = chance(0.4);
  const D = object({ v: NUMBER, i: level(2) });
  return {
    schema: {
      ...object({
        out: NUMBER,
        k: NUMBER,
        p: isShared ? { $ref: '#/$defs/D' } : level(0),
        ...(isShared && { rows: list({ $ref: '#/$defs/D' }) }),
      }),
      ...(isShared && { $defs: { D } }),
    },
  };
}

run(ORIGIN, printShapes, drawSchema);
