/**
 * Print the forms of `literal-beside-container` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/literal-beside-container.mjs`. Nothing is drawn.
 *
 * One declaration of a field has a literal without a type, and another gives the field an object or a list. The literal
 * restricts nothing, so the field shows the children of the container while that applies, whichever of the two is written first,
 * and the whole value while it does not. The names list where the field stands, the literal, where the literal is written, the
 * container, where the container is written, and which comes first.
 */
const NUMBER = { type: 'number' };
const LITERALS = { enum: { enum: [6] }, const: { const: 'a' }, 'null alone': { const: null } };
const WITH_DEFAULT = { a: { ...NUMBER, default: 1 } };
const CONTAINERS = {
  object: { type: 'object', properties: WITH_DEFAULT },
  properties: { properties: WITH_DEFAULT },
  array: { type: 'array', items: NUMBER },
  items: { items: NUMBER, default: [] },
  prefixItems: { prefixItems: [{ ...NUMBER, default: 1 }, NUMBER] },
};
const when = (name, piece) => ({ ...piece, controls: { active: `/${name} === 1` } });
/** What a declaration adds to a field: keys of its own, pieces of it, or what a piece of the object around it says. */
const LITERAL_PLACES = {
  'in the field': (literal) => ({ own: literal }),
  'in a piece': (literal) => ({ pieces: [when('h', literal)] }),
  'in a target': (literal, $defs) => (($defs.L = literal), { pieces: [{ $ref: '#/$defs/L' }] }),
  'in a chosen branch': (literal) => ({ own: { oneOf: [when('h', literal)] } }),
  'around the field': (literal) => ({ around: [when('h', literal)] }),
};
const CONTAINER_PLACES = {
  'in a piece': (container) => ({ pieces: [container] }),
  'in a piece with a condition': (container) => ({ pieces: [when('g', container)] }),
  'in a target with a condition': (container, $defs) => (($defs.C = when('g', container)), { pieces: [{ $ref: '#/$defs/C' }] }),
  'in a chosen branch': (container) => ({ own: { anyOf: [when('g', container)] } }),
  'around the field': (container) => ({ around: [when('g', container)] }),
};
/** Where the field stands. `declare` takes the field and what the pieces around it say of it. */
const beside = (p, around) => ({
  type: 'object',
  properties: { k: NUMBER, ...(p && { p }) },
  ...(around.length && { allOf: around.map(({ controls, ...said }) => ({ properties: { p: said }, controls })) }),
});
const PLACES = {
  property: [(p, around) => ({ o: beside(p, around) }), ['o', 'p'], (p) => ({ o: { k: 0, ...p } })],
  row: [(p, around) => ({ r: { type: 'array', items: beside(p, around) } }), ['r', 0, 'p'], (p) => ({ r: [{ k: 0, ...p }] })],
  tuple: [(p, around) => ({ r: { type: 'array', prefixItems: [beside(p, around)] } }), ['r', 0, 'p'], (p) => ({ r: [{ k: 0, ...p }] })],
  recursion: [
    (p, around, $defs) => {
      const { properties, ...rest } = beside(p, around);
      $defs.N = { ...rest, type: ['object', 'null'], properties: { ...properties, next: { $ref: '#/$defs/N' } } };
      return { n: { $ref: '#/$defs/N' } };
    },
    ['n', 'next', 'p'],
    (p) => ({ n: { k: 0, next: { k: 0, next: null, ...p } } }),
  ],
};
const VALUES = [6, 'a', null, { a: 3, b: 4 }, [4, 5]];

for (const [place, [declare, address, fill]] of Object.entries(PLACES))
  for (const [literalName, literal] of Object.entries(LITERALS)) {
    // Null alone is one more kind of literal, not one more place.
    if (literal.const === null && place !== 'property') continue;
    for (const [literalPlace, putLiteral] of Object.entries(LITERAL_PLACES))
      for (const [containerName, container] of Object.entries(CONTAINERS))
        for (const [containerPlace, putContainer] of Object.entries(CONTAINER_PLACES))
          for (const order of ['literal first', 'container first']) {
            const $defs = {};
            const said = [putLiteral(literal, $defs), putContainer(container, $defs)];
            if (order === 'container first') said.reverse();
            const own = Object.assign({}, ...said.map((each) => each.own));
            const pieces = said.flatMap((each) => each.pieces ?? []);
            const around = said.flatMap((each) => each.around ?? []);
            // A field that only pieces around it declare has no declaration of its own.
            const isOwn = said.some((each) => !each.around);
            const p = isOwn ? { ...own, ...(pieces.length && { allOf: pieces }) } : undefined;
            // The model takes an object only as a part of a larger value.
            const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
            const set = (value) => (isObject(value) ? { merge: fill({ p: value }) } : { set: [address, value] });
            const turn = (name, value) => ({ set: [[name], value] });
            const properties = { g: NUMBER, h: NUMBER, ...declare(p, around, $defs) };
            console.log(
              JSON.stringify({
                name: `literal-beside-container/${place}/${literalName}/${literalPlace}/${containerName}/${containerPlace}/${order}`,
                schema: { type: 'object', properties, $defs },
                initial: { g: 1, h: 1, ...fill({}) },
                steps: [
                  turn('g', 0),
                  turn('g', 1),
                  ...VALUES.flatMap((value) => [set(value), turn('g', 0), turn('g', 1)]),
                  turn('h', 0),
                  set({ a: 5 }),
                  turn('h', 1),
                  { overwrite: { g: 0, h: 1, ...fill({ p: { a: 2 } }) } },
                  turn('g', 1),
                  { merge: { g: 0, h: 0, ...fill({ p: 6 }) } },
                ],
              }),
            );
          }
  }
