/**
 * Print the forms of `hidden-beside-type` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/hidden-beside-type.mjs`. Nothing is drawn.
 *
 * One declaration gives the field `k` rows or names and states no type. Another one states a `type` with the other container only and
 * applies under a condition of its own. While it applies it hides what the value holds. The value belongs to the fields of the first
 * one nevertheless, so it is there again once the type leaves. The names list where the field stands, what gives it its children,
 * the type, which declaration comes first, and how the value arrives.
 */
const NUMBER = { type: 'number' };
const DEEP = { type: 'object', properties: { x: NUMBER } };
const when = (active, piece) => ({ ...piece, controls: { active } });
const give = (k) => ({ properties: { k } });
/** By what a field gives: its declaration for the content of a place, a value with two places and an undeclared name, and a place. */
const CHILDREN = {
  rows: [(content) => ({ items: content }), (a, b) => [a, b], 0],
  places: [(content) => ({ prefixItems: [content] }), (a, b) => [a, b], 0],
  names: [(content) => ({ properties: { e: content } }), (a, b) => ({ e: a, z: b }), 'e'],
};
const TYPES = { rows: ['object', ['object', 'null']], places: ['object', ['object', 'null']], names: ['array', ['array', 'null']] };
/**
 * By where it stands: the form for the two declarations, the way to the object that holds `k`, and the content of a place with two
 * values of it. `u` is the switch, except beside a tag, whose name the model wants to be `kind`.
 */
const FIELDS = {
  'a piece each': [(children, type) => ({ allOf: [when('./u !== 2', give(children)), when('./u === 1', give(type))] })],
  'definitions': [
    (children, type) => ({
      allOf: [when('./u !== 2', { $ref: '#/$defs/C' }), when('./u === 1', { $ref: '#/$defs/T' })],
      $defs: { C: give(children), T: give({ $ref: '#/$defs/K' }), K: type },
    }),
  ],
  'a piece in a piece': [
    (children, type) => ({ allOf: [when('./u !== 2', { allOf: [give(children), when('./u === 1', give(type))] })] }),
  ],
  'a row': [
    (children, type) => ({
      properties: {
        l: { type: 'array', items: { type: 'object', allOf: [when('/u !== 2', give(children)), when('/u === 1', give(type))] } },
      },
    }),
    ['l', 0],
  ],
  'a tag': [
    (children, type) => ({
      oneOf: [
        { properties: { kind: { const: 0 } } },
        { properties: { kind: { const: 1 }, ...give(type).properties } },
        { properties: { kind: { const: 2 } } },
      ],
      allOf: [when('./kind !== 2', give(children))],
      controls: { discriminator: 'kind' },
    }),
  ],
  'objects in it': [
    (children, type) => ({ allOf: [when('./u !== 2', give(children)), when('./u === 1', give(type))] }),
    [],
    DEEP,
    [{ x: 7 }, { x: 8 }],
  ],
};
const put = (way, value) => way.reduceRight((held, step) => (typeof step === 'number' ? [held] : { [step]: held }), value);
for (const [field, [form, way = [], content = NUMBER, [a, b] = [7, 8]]] of Object.entries(FIELDS))
  for (const [children, [declare, hold, place]] of Object.entries(CHILDREN))
    for (const type of TYPES[children])
      for (const first of ['children', 'type']) {
        const { properties, allOf, ...rest } = form(declare(content), { type });
        const isTurned = first === 'type';
        const turn = (list) => (isTurned ? [...list].reverse() : list);
        const pieces = allOf && turn(allOf.map((piece) => (piece.allOf ? { ...piece, allOf: turn(piece.allOf) } : piece)));
        if (properties && isTurned) properties.l.items.allOf.reverse();
        // A tag stands behind the pieces of `allOf`, whatever is written first.
        if (rest.oneOf && isTurned) continue;
        const value = hold(a, b);
        const inside = content === NUMBER ? [place] : [place, 'x'];
        const at = [...way, 'k'];
        const key = rest.controls?.discriminator ?? 'u';
        const load = (u, k) => ({ [key]: u, ...put(way, k === undefined ? {} : { k }) });
        const close = [{ set: [key, 0] }];
        const ARRIVALS = {
          'loaded beside the type': [load(1, value), [...close, { set: [key, 1] }, ...close]],
          'loaded before the type': [load(0, value), [{ set: [key, 1] }, ...close]],
          // The model takes no object from a caller where only a list shows.
          ...(children !== 'names' && {
            'written beside the type': [load(1), [{ set: [at, value] }, ...close]],
            'written anew beside the type': [load(1, value), [{ set: [at, hold(b, a)] }, ...close]],
          }),
          // The handler of `h` gives the value.
          ...(way.length === 0 && {
            'given beside the type': [{ ...load(1), h: 0 }, [{ set: ['h', 1] }, ...close]],
            'given anew beside the type': [{ ...load(1, value), h: 0 }, [{ set: ['h', 1] }, ...close]],
            'given as the type comes': [{ ...load(0, value), h: 0 }, [{ merge: { [key]: 1, h: 1 } }, ...close]],
          }),
          'edited before the type': [load(0, value), [{ set: [[...at, ...inside], 9] }, { set: [key, 1] }, ...close]],
          'closed between': [load(1, value), [{ set: [key, 2] }, ...close]],
          'taken away beside the type': [load(1, value), [{ set: [at, null] }, ...close]],
        };
        for (const [arrival, [initial, steps]] of Object.entries(ARRIVALS)) {
          const isGiven = 'h' in initial;
          console.log(
            JSON.stringify({
              name: `hidden-beside-type/${field}/${children}/${JSON.stringify(type).replace(/"/g, '')}/${first} first/${arrival}`,
              schema: {
                type: 'object',
                properties: { [key]: NUMBER, ...(isGiven && { h: NUMBER }), ...properties },
                allOf: pieces,
                ...rest,
              },
              initial,
              steps,
              ...(isGiven && { inject: { '#/properties/h': [{ when: 1, write: { '/k': { give: hold(b, a) } } }] } }),
            }),
          );
        }
      }
