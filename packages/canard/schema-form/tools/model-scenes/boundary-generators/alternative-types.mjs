/**
 * Print random forms of `alternative-types` of the boundary table, one JSON object a line, without the answers of the model:
 * `node alternative-types.mjs <first seed> <count>`. An alternative that nothing chooses gives a field no settings beside
 * another declaration, and its type restricts the field all the same.
 *
 * field        declared by `properties`, by one or two alternatives without a condition, and by fragments with one
 * type         a number, a text, both, an object or a list, each with `null` or without, or none at all
 * declaration  written out, by a reference, or in an `allOf`; with or without a default
 * host         the root, an object, the rows of a list, or a fragment that itself has a condition
 *
 * Declarations that always apply have one set of kinds, because the engine refuses two when it compiles the form. A field
 * always has one declaration with a type that applies: without one the engine takes the types the others state. The model
 * also intersects the alternatives that a field states itself, which the engine takes as a union, so no field has any.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };
const KINDS = ['number', 'number', 'text', 'text', 'both', 'object', 'list'];

function create(seed) {
  const { chance, pick, count: some, many } = createDice(seed * 8221 + 17);
  const $defs = {};
  let next = 3;
  const write = (names, more = {}) => ({ type: names.length === 1 ? names[0] : names, ...more });
  /** A schema of the kind. A container has its parts in each one. */
  const state = (kind) => {
    const more = chance(0.3) ? ['null'] : [];
    if (kind === 'object') return write(['object', ...more], { properties: { x: { ...N, ...(chance(0.4) && { default: next++ }) } } });
    if (kind === 'list') return write(['array', ...more], { items: N });
    if (kind === 'both') return write(['number', 'string', ...more]);
    return write([kind === 'text' ? 'string' : 'number', ...more], chance(0.4) ? { default: kind === 'text' ? 's' + next++ : next++ } : {});
  };
  const spell = (schema) =>
    pick([
      () => schema,
      () => schema,
      () => {
        const name = 'D' + Object.keys($defs).length;
        $defs[name] = schema;
        return { $ref: '#/$defs/' + name };
      },
      () => ({ allOf: [schema] }),
    ])();
  const always = pick(KINDS);
  const narrow = () => (always === 'both' && chance(0.6) ? pick(['number', 'text']) : always);
  const test = () => `./${pick(['a', 'b'])} ${pick(['===', '===', '!=='])} ${some(1, 2)}`;
  const open = () => ({ properties: { p: spell(state(always)) } });
  const chosen = () => ({
    controls: { active: test() },
    properties: { p: chance(0.12) ? { title: 'untyped' } : spell(state(chance(0.35) ? always : pick(KINDS))) },
  });
  const host = () => {
    const own = chance(0.35);
    const opens = many(own ? 1 : 1, own ? 1 : 2, () => (own ? { properties: { p: spell(state(narrow())) } } : open()));
    const fragments = many(own ? 0 : 1, 3, chosen);
    const keywords = chance(0.5) ? ['allOf', 'oneOf'] : ['anyOf', 'oneOf'];
    const parts = { [keywords[0]]: fragments, [keywords[1]]: opens };
    // A fragment with a condition can hold the alternatives, so they apply with it alone.
    const isInside = own && chance(0.4);
    return {
      type: 'object',
      properties: { a: N, b: N, ...(own && { p: spell(state(always)) }) },
      ...(isInside
        ? { allOf: [...(keywords[0] === 'allOf' ? fragments : []), { controls: { active: test() }, oneOf: opens }] }
        : Object.fromEntries(Object.entries(parts).filter(([, list]) => list.length > 0))),
    };
  };
  const value = () => pick([some(20, 29), 't', null, { x: 7 }, [7], '']);
  const fill = () => ({ a: some(1, 2), b: some(1, 2), ...(chance(0.75) && { p: value() }) });
  const kind = pick(['root', 'root', 'object', 'rows']);
  const inside = host();
  const schema =
    kind === 'root' ? inside : { type: 'object', properties: kind === 'rows' ? { r: { type: 'array', items: inside } } : { o: inside } };
  const initial = kind === 'root' ? fill() : kind === 'rows' ? { r: many(1, 2, fill) } : { o: fill() };
  const at = kind === 'root' ? [] : kind === 'rows' ? ['r', 0] : ['o'];
  const steps = many(3, 6, () =>
    pick([
      () => ({ set: [[...at, 'a'], some(1, 2)] }),
      () => ({ set: [[...at, 'b'], some(1, 2)] }),
      () => ({ set: [[...at, 'p'], pick([some(30, 39), 'u', null])] }),
    ])(),
  );
  return { schema: { ...schema, ...(Object.keys($defs).length > 0 && { $defs }) }, initial, steps };
}

for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(JSON.stringify({ name: `alternative-types/${seed}`, ...create(seed) }));
