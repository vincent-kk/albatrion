/**
 * Print random forms of `own-alternatives` of the boundary table, one JSON object a line, without the answers of the model:
 * `node own-alternatives.mjs <first seed> <count>`. A field states alternatives of its own. The open ones of one `oneOf` or
 * `anyOf` unite into one type, each resolved first with what it holds, unless a condition or a tag chooses a branch of the
 * same keyword (see `mixed-alternatives`); that type, the field's own `type`, the pieces a
 * condition chooses and the other declarations of the field all restrict the value.
 *
 * field        with a `type` or without, with one keyword or both, some of it in an `allOf` or behind a reference
 * alternative  a type or none, by a reference, in an `allOf`, with alternatives of its own or a piece a condition chooses;
 *              open, chosen by a condition, or, below an object with a tag, chosen by the tag
 * beside       nothing, another declaration that always applies, or one that a condition brings, with a default at times
 * host         the root, an object or the rows of a list
 *
 * A field without a `type` has alternatives with a type and none that all kinds of a container share with a plain value,
 * because the engine takes the type of its input from them and refuses the form when it is built.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };
const SETS = [['number'], ['string'], ['null'], ['string', 'null'], ['number', 'null'], ['number', 'string'], ['number', 'string', 'null']];

function create(seed) {
  const { chance, pick, count: some, many } = createDice(seed * 6007 + 41);
  const $defs = {};
  let next = 3;
  const write = (names) => ({ type: names.length === 1 ? names[0] : names });
  const refer = (schema) => {
    const name = 'D' + Object.keys($defs).length;
    $defs[name] = schema;
    return { $ref: '#/$defs/' + name };
  };
  const test = () => `../${pick(['a', 'b'])} ${pick(['===', '===', '!=='])} ${some(1, 2)}`;
  const chosen = (schema) => ({ ...schema, controls: { active: test() } });
  const groups = (depth, needsTypes) => {
    const keywords = chance(0.2) ? ['oneOf', 'anyOf'] : [pick(['oneOf', 'anyOf'])];
    return Object.fromEntries(
      keywords.map((keyword) => {
        const open = many(1, 3, () => alternative(depth, needsTypes));
        const pieces = chance(0.3) ? many(1, 2, () => chosen(write(pick(SETS)))) : [];
        return [keyword, chance(0.5) ? [...pieces, ...open] : [...open, ...pieces]];
      }),
    );
  };
  const alternative = (depth, needsTypes) =>
    pick([
      () => write(pick(SETS)),
      () => write(pick(SETS)),
      () => write(pick(SETS)),
      () => (needsTypes ? write(pick(SETS)) : { title: 'any' }),
      () => refer(write(pick(SETS))),
      () => ({ allOf: [write(pick(SETS))] }),
      () => ({ ...write(pick(SETS)), allOf: [chosen(write(pick(SETS)))] }),
      () => (depth > 0 ? groups(depth - 1, needsTypes) : write(pick(SETS))),
    ])();
  const field = () => {
    const needsTypes = chance(0.5);
    const own = { ...(needsTypes ? {} : write(pick(SETS.slice(4)))), ...groups(1, needsTypes), ...(chance(0.25) && { default: next++ }) };
    return pick([() => own, () => own, () => refer(own), () => ({ allOf: [own] })])();
  };
  const beside = () => {
    const other = { ...write(pick(SETS)), ...(chance(0.3) && { default: next++ }) };
    const holder = { properties: { p: chance(0.7) ? other : { ...groups(0, true) } } };
    return pick([
      () => ({}),
      () => ({}),
      () => ({ allOf: [holder] }),
      () => ({ allOf: [{ controls: { active: `./${pick(['a', 'b'])} === ${some(1, 2)}` }, ...holder }] }),
      () => ({ allOf: [{ controls: { active: `./a === 1` }, ...holder }, { controls: { active: `./b === 1` }, properties: { p: write(pick(SETS)) } }] }),
    ])();
  };
  const host = () => ({ type: 'object', properties: { a: N, b: N, p: field() }, ...beside() });
  const value = () => pick([some(20, 29), 't', null, '']);
  const fill = () => ({ a: some(1, 2), b: some(1, 2), ...(chance(0.8) && { p: value() }) });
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
  console.log(JSON.stringify({ name: `own-alternatives/${seed}`, ...create(seed) }));
