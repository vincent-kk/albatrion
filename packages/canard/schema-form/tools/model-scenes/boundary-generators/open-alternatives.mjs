/**
 * Print random forms of `open-alternatives` of the boundary table, one JSON object a line, without the answers of the model:
 * `node open-alternatives.mjs <first seed> <count>`. An open alternative is a branch of an `oneOf` or `anyOf` without a
 * condition and without a tag. Its settings count only while it brings the one shape its address has, and then with
 * everything an `allOf`, a condition, an `if` or a tag states inside that shape.
 *
 * keyword  one to three open branches in `oneOf`, `anyOf` or both, some of them beside a branch with a condition
 * beside   `properties`, a piece that always applies, a piece with a condition, or a reference to an object with a tag
 * branch   the field itself, below an `allOf`, a condition, an `if` or another open branch, or by a reference, which can
 *          hold the condition
 * field    a number, a text, an object, with a tag of its own or not, or a list; written out, by a reference, or with pieces of its own
 * setting  a default, a formula, a handler, an `active` or an option of the output
 * host     the root, an object, the rows of a list, one definition for both, or a definition whose rows recur
 *
 * An `if` directly in a branch gives the engine a schema of its own, because the model reads the same condition as an
 * `active`. The table leaves out the steps the model does not take and the forms it does not answer.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };
/** Marks a declaration that has a handler until the address of the declaration is known. */
const HANDLER = Symbol('handler');
/** Marks a branch whose last `allOf` piece the engine reads as an `if`, with what applies otherwise. */
const AS_IF = Symbol('as if');

function create(seed) {
  const { chance, pick, count, many } = createDice(seed * 7577 + 29);
  const when = (active, schema) => ({ ...schema, controls: { ...schema.controls, active } });
  const $defs = {};
  const define = (prefix, schema) => {
    const name = prefix + Object.keys($defs).length;
    $defs[name] = schema;
    return { $ref: '#/$defs/' + name };
  };
  const kind = pick(['number', 'number', 'number', 'number', 'text', 'object', 'list']);
  const usesIf = chance(0.2);
  const hasHandlers = !usesIf && kind === 'number' && chance(0.5);
  let next = 3;
  /** What one declaration states about a field, without its type. A piece of a field has no handler. */
  const settle = (isField = false) => {
    const value = next++;
    if (kind === 'text')
      return { ...(chance(0.5) && { default: 's' + value }), ...(chance(0.5) && { options: { omitEmpty: false } }) };
    const controls = {
      ...(chance(0.15) && { derived: `../a + ${value}` }),
      ...(chance(0.08) && { active: `../a ${pick(['===', '!=='])} ${count(1, 2)}` }),
    };
    return {
      ...(chance(0.65) && { default: value }),
      ...(Object.keys(controls).length > 0 && { controls }),
      ...(isField &&
        hasHandlers &&
        chance(0.55) && {
          [HANDLER]: [{ ...(chance(0.15) && { when: 1 }), write: { '/out': pick([value * 11, { add: value }]) } }],
        }),
    };
  };
  const part = () => ({ ...N, ...(chance(0.7) && { default: next++ }) });
  const hasRecords = chance(0.5);
  /** One declaration of the field, with the parts of a container counted on their own. */
  const state = (isField = false) => {
    if (kind === 'object' && isField && chance(0.25))
      return {
        type: 'object',
        properties: { kind: N, ...(chance(0.4) && { x: part() }) },
        controls: { discriminator: 'kind' },
        [pick(['oneOf', 'anyOf'])]: [1, 2].map((value) => ({
          properties: { kind: { ...N, const: value }, ...(chance(0.8) && { x: part() }), ...(chance(0.3) && { y: part() }) },
        })),
      };
    if (kind === 'object')
      return {
        type: 'object',
        properties: Object.fromEntries(
          pick([['x'], ['x', 'y'], ['y']]).map((name) => [name, part()]),
        ),
        ...(chance(0.3) && { options: { omitEmpty: false } }),
      };
    if (kind === 'list')
      return {
        type: 'array',
        items: hasRecords ? { type: 'object', properties: { x: part() } } : part(),
        ...(chance(0.4) && { options: { omitTrailingEmpty: true } }),
      };
    return { type: kind === 'text' ? 'string' : 'number', ...settle(isField) };
  };
  const isLeaf = kind === 'number' || kind === 'text';
  const above = () => `../a ${pick(['===', '==='])} ${count(1, 2)}`;
  /** A piece with its condition, which can stand in the definition the piece refers to. */
  const choose = (prefix, active, schema) =>
    chance(0.25) ? define(prefix, when(active, schema)) : when(active, schema);
  /** A piece inside a declaration. A container has its parts in every piece, so only its settings differ. */
  const piece = () => (isLeaf ? { type: kind === 'text' ? 'string' : 'number', ...settle() } : state());
  /** The ways to write a declaration of the field. */
  const declare = () =>
    pick([
      () => state(true),
      () => state(true),
      () => define('D', state(true)),
      () => ({ allOf: [define('D', state())] }),
      () => ({ allOf: [piece(), piece()] }),
      () => ({ ...state(true), allOf: [piece()] }),
      () => ({ ...state(true), allOf: [choose('D', above(), piece())] }),
      () => ({ ...state(), [pick(['oneOf', 'anyOf'])]: [choose('D', above(), piece())] }),
      () => ({ ...state(), [pick(['oneOf', 'anyOf'])]: many(1, 2, piece) }),
      () => ({ ...state(), allOf: [{ oneOf: [piece()] }] }),
      () => ({ ...define('D', state(true)), ...(isLeaf ? settle(true) : {}) }),
    ])();
  const beside = () => ({ ...N, ...(chance(0.6) && { default: next++ }) });
  const holdOnly = () => ({ properties: { p: declare() } });
  const here = () => `./a ${pick(['===', '===', '!=='])} ${count(1, 2)}`;
  const tag = (value) => ({ properties: { kind: { ...N, const: value }, ...(chance(0.75) && { p: declare() }) } });
  /** An object with branches a tag chooses. All its branches need one, so the open ones stand beside a reference to it. */
  const tagged = () => ({
    type: 'object',
    properties: { a: N, kind: N, ...(chance(0.3) && { p: declare() }) },
    controls: { discriminator: 'kind' },
    [pick(['oneOf', 'anyOf'])]: [tag(1), tag(2)],
  });
  const open = (depth = 0) =>
    pick([
      holdOnly,
      holdOnly,
      holdOnly,
      () => ({ properties: { p: declare(), q: beside() } }),
      () => ({ properties: { q: beside() } }),
      () => ({ title: 'open', allOf: [holdOnly()] }),
      () => ({ ...(chance(0.5) && holdOnly()), allOf: [choose('B', here(), holdOnly())] }),
      () => {
        const value = count(1, 2);
        const other = chance(0.5) && holdOnly();
        return {
          ...(chance(0.6) ? holdOnly() : { title: 'open' }),
          allOf: [
            when(`./a === ${value}`, holdOnly()),
            ...(other ? [when(`./a !== ${value}`, other)] : []),
          ],
          ...(usesIf && { [AS_IF]: value }),
        };
      },
      () => (depth < 2 ? { [pick(['oneOf', 'anyOf'])]: many(1, 2, () => open(depth + 1)) } : holdOnly()),
      () => define('B', open(depth + 1)),
    ])();
  const mixed = () => (chance(0.2) ? choose('B', here(), holdOnly()) : open());
  /** The declarations of the field at one host. */
  const host = () => {
    const keywords = pick([['oneOf'], ['oneOf'], ['anyOf'], ['oneOf', 'anyOf']]);
    const allOf = [
      ...(chance(0.22) ? [holdOnly()] : []),
      ...(chance(0.25) ? [when(here(), holdOnly())] : []),
    ];
    return {
      ...(chance(0.15) && define('T', tagged())),
      type: 'object',
      properties: { a: N, kind: N, ...(chance(0.3) && { p: declare() }) },
      ...(allOf.length > 0 && { allOf }),
      ...Object.fromEntries(keywords.map((keyword) => [keyword, many(1, 3, keywords.length > 1 ? open : mixed)])),
    };
  };
  const place = pick(['root', 'root', 'object', 'rows', 'shared', 'recurring']);
  const values = { number: [7, 1, 0], text: ['t', ''], object: [{ x: 7 }, {}, { y: 1 }, { kind: 1 }, { kind: 2, x: 7 }], list: hasRecords ? [[{}], [], [{ x: 7 }, {}]] : [[7], [], [null, 7]] }[kind];
  const fill = (deep = 0) => ({
    a: count(1, 3),
    ...(chance(0.5) && { kind: count(1, 3) }),
    ...(chance(0.35) && { p: kind === 'list' ? [] : pick(values) }),
    ...(deep > 0 && { s: many(0, 2, () => fill(deep - 1)) }),
  });
  let schema;
  let initial;
  let paths;
  if (place === 'root') {
    schema = host();
    initial = fill();
    paths = [[]];
  } else {
    const isRecurring = place === 'recurring';
    const inner = host();
    const shared = place === 'shared' || isRecurring ? { $ref: '#/$defs/H' } : inner;
    if (isRecurring) inner.properties.s = { type: 'array', items: shared };
    if (shared !== inner) $defs.H = inner;
    const deep = isRecurring ? 1 : 0;
    const hasObject = place !== 'rows';
    const hasRows = place === 'rows' || place === 'shared';
    schema = {
      type: 'object',
      properties: {
        ...(hasObject && { o: shared }),
        ...(hasRows && { r: { type: 'array', items: shared } }),
      },
    };
    initial = {
      ...(hasObject && { o: fill(deep) }),
      ...(hasRows && { r: many(1, 2, () => fill(deep)) }),
    };
    paths = [...(hasObject ? [['o']] : []), ...(hasRows ? [['r', 0]] : []), ...(isRecurring ? [['o', 's', 0]] : [])];
  }
  if (hasHandlers) schema.properties.out = N;
  if (Object.keys($defs).length > 0) schema.$defs = $defs;
  const steps = many(3, 5, () => {
    const at = pick(paths);
    return pick([
      () => ({ set: [[...at, 'a'], count(1, 3)] }),
      () => ({ set: [[...at, 'a'], count(1, 2)] }),
      () => ({ set: [[...at, 'kind'], count(1, 3)] }),
      () => ({ set: [[...at, 'p'], pick(values)] }),
      () => (at.length === 2 ? { push: [['r'], fill()] } : { set: [[...at, 'a'], count(1, 3)] }),
    ])();
  });
  return finish(schema, initial, steps);
}

/** Take the marks out of a schema: the handlers by address, and what the engine reads where it has an `if`. */
function finish(schema, initial, steps) {
  const inject = {};
  let hasIf = false;
  const read = (value, address, isEngine) => {
    if (Array.isArray(value)) return value.map((each, index) => read(each, `${address}/${index}`, isEngine));
    if (typeof value !== 'object' || value === null) return value;
    if (value[HANDLER]) inject[address] = value[HANDLER];
    const plain = Object.fromEntries(
      Object.entries(value).map(([key, each]) => [key, read(each, `${address}/${key}`, isEngine)]),
    );
    if (value[AS_IF] === undefined || !isEngine) return plain;
    hasIf = true;
    const { allOf, ...rest } = plain;
    const [yes, no] = allOf.map(({ controls: _, ...others }) => others);
    return {
      ...rest,
      if: { type: 'object', properties: { a: { const: value[AS_IF] } }, required: ['a'] },
      then: yes,
      ...(no && { else: no }),
    };
  };
  const forModel = read(schema, '#', false);
  const forEngine = read(schema, '#', true);
  return {
    schema: forModel,
    ...(hasIf && { engineSchema: forEngine }),
    initial,
    steps,
    ...(Object.keys(inject).length > 0 && { inject }),
  };
}

for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(JSON.stringify({ name: `open-alternatives/${seed}`, ...create(seed) }));
