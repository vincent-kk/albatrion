/**
 * Print the forms of `names-of-a-null-piece` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/names-of-a-null-piece.mjs`. Nothing is drawn.
 *
 * A piece states fields or rows beside the type `null`. None of them can show, but what a load, or a new row of a list, gives
 * those names is theirs while the piece applies and goes with it; the other keys stay with the object. A later write or merge
 * finds a value there and leaves the names with the address. The names list what the piece states, what the field has beside
 * it, where the field stands, and the inputs. `h` is 1 while the piece applies.
 */
const N = { type: 'number' };
const when = (h, schema) => ({ controls: { active: `/h === ${h}` }, ...schema });
/** What the piece states, a value for the field, another one, and a value to merge. */
const STATED = {
  'one field': [{ properties: { x: N } }, { x: 2, q: 3 }, { x: 5, y: 6 }, { x: 7, r: 8 }],
  'two fields': [{ properties: { x: N, y: { type: 'object', properties: { z: N } } } }, { x: 2, y: { z: 1, w: 4 }, q: 3 }, { y: { z: 9 } }, { y: { w: 5 } }],
  'fields of a piece in it': [{ allOf: [{ properties: { x: N } }] }, { x: 2, q: 3 }, { x: 5, y: 6 }, { x: 7, r: 8 }],
  'a field with a default': [{ properties: { x: { ...N, default: 9 } } }, { q: 3 }, { x: 5 }, { r: 8 }],
  rows: [{ items: N }, [1, 2], [3], undefined],
  'a first row': [{ prefixItems: [N] }, [1, 2], [3], undefined],
  'rows of objects': [{ items: { type: 'object', properties: { x: N } } }, [{ x: 1, q: 2 }, {}], [{ q: 3 }], undefined],
};
/** What declares the field: itself with the piece in it, or two pieces around it, the second of which states no type. */
const inside = (p) => ({ properties: { p } });
/** The piece in a definition that several ways bring: nothing chooses the branches, so it narrows only them there and the field outside. */
const G = { $ref: '#/$defs/G' };
const shared = (piece, p) => ({ ...inside(p), $defs: { G: { allOf: [when(1, piece)] } } });
const FIELDS = {
  alone: (piece) => inside({ allOf: [when(1, piece)] }),
  'with a title': (piece) => inside({ title: 'P', allOf: [when(1, piece)] }),
  'beside another null': (piece) => inside({ allOf: [when(1, piece), when(1, { type: 'null' })] }),
  'beside a null that stays': (piece) => inside({ allOf: [when(1, piece), when(0, { type: 'null' })] }),
  'beside the same names': (piece) => inside({ allOf: [when(1, piece), when(0, Object.fromEntries(Object.entries(piece).filter(([key]) => key !== 'type')))] }),
  'by two ways, inside a branch first': (piece) => shared(piece, { oneOf: [G], allOf: [G] }),
  'by two ways, outside first': (piece) => shared(piece, { allOf: [G, { oneOf: [G] }] }),
  'by two branches': (piece) => shared(piece, { oneOf: [G], anyOf: [G] }),
  'by a branch and a closed way': (piece) => shared(piece, { allOf: [when(2, G)], oneOf: [G] }),
  'brought by the piece': (piece) => ({ allOf: [when(1, inside(piece)), when(0, inside({ title: 'F' }))] }),
};
const PLACES = {
  root: [(own) => own, (p) => ({ p })],
  'an object': [(own) => ({ properties: { o: { type: 'object', ...own } } }), (p) => ({ o: { p } })],
  'a row': [(own) => ({ properties: { l: { type: 'array', items: { type: 'object', ...own } } } }), (p) => ({ l: [{ p }] })],
  'a recursion': [
    ({ properties, ...own }) => ({ properties: { t: { $ref: '#/$defs/T' } }, $defs: { T: { type: 'array', items: { type: 'object', properties: { ...properties, t: { $ref: '#/$defs/T' } }, ...own } } } }),
    (p) => ({ t: [{ t: [{ p }] }] }),
  ],
};
const h = (value) => ({ set: ['h', value] });
const INPUTS = {
  'loaded with the piece': (give, held) => [{ h: 1, ...give(held) }, [h(0), h(1), h(0)]],
  'loaded without it': (give, held) => [{ h: 0, ...give(held) }, [h(1), h(0), h(1)]],
  'loaded without a value': (give, held) => [{ h: 1 }, [{ overwrite: { h: 1, ...give(held) } }, h(0), h(1)]],
  'loaded with a scalar': (give, held) => [{ h: 1, ...give(5) }, [h(0), { overwrite: { h: 1, ...give(held) } }, h(0)]],
  'given meanwhile': (give, held, other) => [{ h: 1, ...give(held) }, [{ overwrite: { h: 1, ...give(other) } }, h(0), h(1), h(0)]],
  'merged meanwhile': (give, held, other, patch) => patch && [{ h: 1, ...give(held) }, [{ merge: give(patch) }, h(0), h(1), h(0)]],
  'given as it leaves': (give, held, other) => [{ h: 1, ...give(held) }, [{ overwrite: { h: 0, ...give(other) } }, h(1), h(0)]],
  'given as it comes': (give, held, other) => [{ h: 0, ...give(held) }, [{ overwrite: { h: 1, ...give(other) } }, h(0)]],
};

for (const [what, [stated, held, other, patch]] of Object.entries(STATED))
  for (const [field, around] of Object.entries(FIELDS)) {
    const { $defs, ...own } = around({ type: 'null', ...stated });
    for (const [place, [build, give]] of Object.entries(PLACES))
      for (const [inputs, list] of Object.entries(INPUTS)) {
        // A merge replaces a list as a whole, so it does not reach what lies in a row.
        const isInRow = place === 'a row' || place === 'a recursion';
        const built = isInRow && inputs === 'merged meanwhile' ? undefined : list(give, held, other, patch);
        if (!built) continue;
        const { properties, ...rest } = build(own);
        const definitions = { ...rest.$defs, ...$defs };
        console.log(
          JSON.stringify({
            name: ['names-of-a-null-piece', what, field, place, inputs].join('/'),
            schema: {
              type: 'object',
              properties: { h: N, ...properties },
              ...rest,
              ...($defs && { $defs: definitions }),
            },
            inject: {},
            initial: built[0],
            steps: built[1],
          }),
        );
      }
  }
