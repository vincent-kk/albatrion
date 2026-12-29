/**
 * Print random forms of `mixed-alternatives` of the boundary table, one JSON object a line, without the answers of the
 * model: `node mixed-alternatives.mjs <first seed> <count>`. A field states a `oneOf` or an `anyOf` in which a condition or a
 * tag chooses some branches and nothing chooses others. Only the branches chosen now restrict the type of the field; the
 * others are there for the validator. A keyword of open branches alone beside it still restricts.
 *
 * tag          stated by the branch, by the target of its reference, by the target of the reference of the tag; or only in a
 *              group of the branch, where it is no tag of the branch
 * branch       with a tag, with a condition, with both, or with neither: a bare `null`, an object, a text, a number
 * value        an object with a matching tag, with none that matches, without one, `null`, a text; then written
 * host         the root, an object or the rows of a list
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };

function create(seed) {
  const { chance, pick, count: some, many } = createDice(seed * 7043 + 19);
  const $defs = {};
  let next = 3;
  const refer = (schema) => {
    const name = 'D' + Object.keys($defs).length;
    $defs[name] = schema;
    return { $ref: '#/$defs/' + name };
  };
  const leaf = (name) => ({ [name]: { ...N, ...(chance(0.4) && { default: next++ }) } });
  const object = (properties) => ({ ...(chance(0.8) && { type: 'object' }), properties });
  const outside = () => `../a === ${some(1, 2)}`;
  const inside = () => `./k === ${some(1, 2)}`;
  const when = (schema) => ({ ...schema, controls: { active: chance(0.5) ? outside() : inside() } });
  const tag = (value) => ({ kind: { ...N, const: value } });
  const tagged = (value) => {
    const name = pick(['x', 'y', 'z']);
    return pick([
      () => object({ ...tag(value), ...leaf(name) }),
      () => object({ ...tag(value), ...leaf(name) }),
      () => refer(object({ ...tag(value), ...leaf(name) })),
      () => object({ kind: refer(tag(value).kind), ...leaf(name) }),
    ])();
  };
  const untagged = () =>
    pick([
      () => ({ type: 'null' }),
      () => ({ type: 'null' }),
      () => refer({ type: 'null' }),
      () => object(leaf(pick(['x', 'w']))),
      () => ({ type: 'object', anyOf: [{ properties: { ...tag(some(1, 2)), ...leaf('w') } }] }),
      () => ({ type: 'string' }),
      () => N,
    ])();
  const shuffle = (list) => list.map((item) => [chance(0.5), item]).sort(([left], [right]) => left - right).map(([, item]) => item);
  const container = () => {
    const hasTag = chance(0.7);
    const chosen = hasTag
      ? [1, 2].slice(0, some(1, 2)).map((value) => (chance(0.25) ? when(tagged(value)) : tagged(value)))
      : many(1, 2, () => when(object(leaf(pick(['x', 'y'])))));
    const conditional = hasTag && chance(0.3) ? [when(object(leaf('w')))] : [];
    const branches = shuffle([...chosen, ...conditional, ...many(1, 2, untagged)]);
    return {
      type: pick([['object', 'null'], ['object', 'null'], 'object', ['object', 'string', 'null']]),
      ...(hasTag && { controls: { discriminator: 'kind' } }),
      properties: { k: N, ...(hasTag && chance(0.5) && { kind: N }) },
      [pick(['oneOf', 'anyOf'])]: branches,
    };
  };
  const plain = () => {
    const types = ['number', 'string', 'null'];
    const one = () => ({ type: chance(0.3) ? [pick(types), 'null'].filter((name, index, all) => all.indexOf(name) === index) : pick(types) });
    const choice = shuffle([{ ...one(), controls: { active: outside() } }, one(), ...(chance(0.5) ? [one()] : [])]);
    const [keyword, other] = chance(0.5) ? ['oneOf', 'anyOf'] : ['anyOf', 'oneOf'];
    return {
      type: pick([['number', 'null'], ['string', 'null'], ['number', 'string', 'null']]),
      [keyword]: choice,
      ...(chance(0.35) && { [other]: [one(), one()] }),
      ...(chance(0.2) && { default: next++ }),
    };
  };
  const isPlain = chance(0.3);
  const field = isPlain ? plain() : container();
  // A fragment of an `allOf` may not state a `discriminator`.
  const placed = pick([() => field, () => field, () => refer(field), () => (field.controls ? field : { allOf: [field] })])();
  const host = { type: 'object', properties: { a: N, p: placed } };
  const value = () =>
    isPlain
      ? pick([some(20, 29), 't', null])
      : pick([() => ({ kind: some(1, 2), x: some(20, 29), y: 7 }), () => ({ kind: some(1, 2), k: some(1, 2), x: 5 }), () => ({ kind: 9 }), () => ({}), () => ({ k: 1 }), () => null, () => 't'])();
  const fill = () => ({ a: some(1, 2), ...(chance(0.85) && { p: value() }) });
  const kind = pick(['root', 'root', 'object', 'rows']);
  const schema = kind === 'root' ? host : { type: 'object', properties: kind === 'rows' ? { r: { type: 'array', items: host } } : { o: host } };
  const initial = kind === 'root' ? fill() : kind === 'rows' ? { r: many(1, 2, fill) } : { o: fill() };
  const at = kind === 'root' ? [] : kind === 'rows' ? ['r', 0] : ['o'];
  const steps = many(3, 6, () =>
    pick([
      () => ({ set: [[...at, 'a'], some(1, 2)] }),
      () => ({ set: [[...at, 'p'], value()] }),
      () => ({ set: [[...at, 'p'], null] }),
      ...(isPlain ? [] : [() => ({ set: [[...at, 'p', 'kind'], pick([1, 2, 9])] }), () => ({ set: [[...at, 'p', 'k'], some(1, 2)] })]),
    ])(),
  );
  return { schema: { ...schema, ...(Object.keys($defs).length > 0 && { $defs }) }, initial, steps };
}

for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(JSON.stringify({ name: `mixed-alternatives/${seed}`, ...create(seed) }));
