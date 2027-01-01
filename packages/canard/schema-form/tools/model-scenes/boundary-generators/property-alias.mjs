/**
 * Print the forms drawn for the origin `property-alias`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/property-alias.mjs`. A field refers to a place that is a field itself instead of a
 * definition: another property, one below it, or the items of a list. Both have what the place states, each at its own address,
 * whichever is written first; `written` writes the place out at the second field.
 */
const number = { type: 'number' };
/** What the place states, seen from a field beside `v`. */
const facets = {
  default: { ...number, default: 7 },
  derived: { ...number, controls: { derived: '../v + 1' } },
  active: { ...number, default: 7, controls: { active: '../v !== 5' } },
  visible: { ...number, default: 7, controls: { visible: '../v !== 5' } },
  piece: { ...number, allOf: [{ default: 7 }, { controls: { active: '../v === 5' }, default: 8 }] },
  handler: { ...number, handled: 1 },
};
const object = (properties, more = {}) => ({ type: 'object', properties, ...more });
/** A reference with nothing beside it, one with a title, two of them, or the place written out. */
const uses = {
  bare: (ref) => ({ b: { $ref: ref } }),
  title: (ref) => ({ b: { $ref: ref, title: 'b' } }),
  two: (ref) => ({ b: { $ref: ref }, c: { $ref: ref } }),
  written: (_, facet) => ({ b: facet }),
};
const inputs = { v: number, w: number };
/** Where the place is and where the field that refers to it. Each gives the schema, the place and a value. */
const places = {
  property: { ref: '#/properties/a', make: (facet, use, isFirst) => object({ ...inputs, ...(isFirst ? { a: facet, ...use } : { ...use, a: facet }), out: number }), value: {} },
  below: { ref: '#/properties/o/properties/a', make: (facet, use, isFirst) => object({ ...(isFirst ? { o: object({ ...inputs, a: facet }), p: object({ ...inputs, ...use }) } : { p: object({ ...inputs, ...use }), o: object({ ...inputs, a: facet }) }), out: number }), value: { o: {}, p: {} } },
  row: { ref: '#/properties/r/items/properties/a', make: (facet, use, isFirst) => object({ ...(isFirst ? { r: { type: 'array', items: object({ ...inputs, a: facet }) }, q: { type: 'array', items: object({ ...inputs, ...use }) } } : { q: { type: 'array', items: object({ ...inputs, ...use }) }, r: { type: 'array', items: object({ ...inputs, a: facet }) } }), out: number }), value: { r: [{}], q: [{}] } },
  level: { ref: '#/$defs/N/properties/a', make: (facet, use, isFirst) => object({ p: { $ref: '#/$defs/N' }, out: number }, { $defs: { N: { type: ['object', 'null'], properties: { ...inputs, ...(isFirst ? { a: facet, ...use } : { ...use, a: facet }), next: { $ref: '#/$defs/N' } } } } }), value: { p: { next: { next: null } } } },
  definition: { ref: '#/$defs/F', make: (facet, use) => object({ ...inputs, a: { $ref: '#/$defs/F' }, ...use, out: number }, { $defs: { F: facet } }), value: {} },
};
/** Put `v` and `w` beside every field of the value. */
const fill = (value, at, isInside = true) => {
  if (Array.isArray(value)) return value.map((each) => fill(each, at));
  if (value === null) return null;
  const below = Object.fromEntries(Object.entries(value).map(([key, each]) => [key, fill(each, at)]));
  return isInside ? { ...at, ...below } : below;
};
for (const [place, { ref, make, value }] of Object.entries(places))
  for (const [facetName, facet] of Object.entries(facets))
    for (const [useName, use] of Object.entries(uses))
      for (const isFirst of place === 'definition' ? [true] : [true, false]) {
        const isOwn = place === 'property' || place === 'definition';
        const schema = structuredClone(make(facet, use(ref, facet), isFirst));
        const inject = {};
        /** Move each handler to the table the model reads. */
        const collect = (at, path) => {
          if (typeof at !== 'object' || at === null) return;
          if (at.handled) inject[path] = [{ write: { '/out': { add: 1 } } }];
          delete at.handled;
          for (const [key, child] of Object.entries(at)) collect(child, `${path}/${key}`);
        };
        collect(schema, '#');
        const at = (v, w) => fill(value, { v, w }, isOwn);
        console.log(
          JSON.stringify({
            name: ['property-alias', place, facetName, useName, isFirst ? 'first' : 'second'].join('/'),
            schema,
            initial: at(3, 0),
            steps: [{ merge: at(5, 0) }, { merge: at(5, 1) }, { overwrite: at(6, 1) }, { overwrite: at(5, 2) }],
            ...(Object.keys(inject).length && { inject }),
          }),
        );
      }
