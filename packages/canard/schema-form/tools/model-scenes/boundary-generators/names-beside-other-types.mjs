/**
 * Print the forms of `names-beside-other-types` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/names-beside-other-types.mjs`. Nothing is drawn.
 *
 * A piece states fields or rows beside a type that takes no such value, at a field that needs a node of several types for it.
 * None of them can show, but what a load, or a new row of a list, gives those names goes with the piece. The names list the
 * types of the piece, what it states, what the field is without it, where the field stands, and the inputs. `h` is 1 while the
 * piece applies. The forms with null alone are `tools/model-scenes/boundary-generators/names-of-a-null-piece.mjs`.
 */
const N = { type: 'number' };
const TYPES = { null: 'null', number: 'number', text: 'string', 'number or null': ['number', 'null'], 'a list': 'array', 'an object': 'object' };
/** What the piece states, a value for the field, another one, and a value to merge. */
const STATED = {
  'one field': [{ properties: { x: N } }, { x: 2, q: 3 }, { x: 5, y: 6 }, { x: 7, r: 8 }],
  'two fields': [{ properties: { x: N, y: { type: 'object', properties: { z: N } } } }, { x: 2, y: { z: 1, w: 4 }, q: 3 }, { y: { z: 9 } }, { y: { w: 5 } }],
  'fields of a piece in it': [{ allOf: [{ properties: { x: N } }] }, { x: 2, q: 3 }, { x: 5, y: 6 }, { x: 7, r: 8 }],
  rows: [{ items: N }, [1, 2], [3], undefined],
  'a first row': [{ prefixItems: [N] }, [1, 2], [3], undefined],
};
/** Whether the names need a node of the other container, or of a container beside a scalar. */
const needsSeveralTypes = (type, stated, own) => {
  if (type === 'null') return 'enum' in own;
  const isList = 'items' in stated || 'prefixItems' in stated;
  return type !== (isList ? 'array' : 'object');
};
const OTHERS = { nothing: {}, 'an enum': { enum: [1, 2] } };
const PLACES = {
  root: [(p) => ({ properties: { p } }), (p) => ({ p })],
  'an object': [(p) => ({ properties: { o: { type: 'object', properties: { p } } } }), (p) => ({ o: { p } })],
  'a row': [(p) => ({ properties: { l: { type: 'array', items: { type: 'object', properties: { p } } } } }), (p) => ({ l: [{ p }] })],
  'a recursion': [
    (p) => ({ properties: { t: { $ref: '#/$defs/T' } }, $defs: { T: { type: 'array', items: { type: 'object', properties: { p, t: { $ref: '#/$defs/T' } } } } } }),
    (p) => ({ t: [{ t: [{ p }] }] }),
  ],
};
const h = (value) => ({ set: ['h', value] });
const INPUTS = {
  'loaded with the piece': (give, held) => [{ h: 1, ...give(held) }, [h(0), h(1), h(0)]],
  'loaded without it': (give, held) => [{ h: 0, ...give(held) }, [h(1), h(0), h(1)]],
  'given meanwhile': (give, held, other) => [{ h: 1, ...give(held) }, [{ overwrite: { h: 1, ...give(other) } }, h(0), h(1), h(0)]],
  'merged meanwhile': (give, held, other, patch) => patch && [{ h: 1, ...give(held) }, [{ merge: give(patch) }, h(0), h(1), h(0)]],
  'given as it leaves': (give, held, other) => [{ h: 1, ...give(held) }, [{ overwrite: { h: 0, ...give(other) } }, h(1), h(0)]],
  'given as it comes': (give, held, other) => [{ h: 0, ...give(held) }, [{ overwrite: { h: 1, ...give(other) } }, h(0)]],
};

for (const [name, type] of Object.entries(TYPES))
  for (const [what, [stated, held, other, patch]] of Object.entries(STATED))
    for (const [without, own] of Object.entries(OTHERS)) {
      if (!needsSeveralTypes(type, stated, own)) continue;
      const p = { ...own, allOf: [{ controls: { active: '/h === 1' }, type, ...stated }] };
      for (const [place, [around, give]] of Object.entries(PLACES))
        for (const [inputs, list] of Object.entries(INPUTS)) {
          // A merge replaces a list as a whole, so it does not reach what lies in a row.
          const built = (place === 'a row' || place === 'a recursion') && inputs === 'merged meanwhile' ? undefined : list(give, held, other, patch);
          if (!built) continue;
          const { properties, ...rest } = around(p);
          console.log(
            JSON.stringify({
              name: ['names-beside-other-types', name, what, without, place, inputs].join('/'),
              schema: { type: 'object', properties: { h: N, ...properties }, ...rest },
              inject: {},
              initial: built[0],
              steps: built[1],
            }),
          );
        }
    }
