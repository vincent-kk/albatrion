/**
 * Print random forms of `shared-conditions` of the boundary table, one JSON object a line, without the answers of the model:
 * `node shared-conditions.mjs <first seed> <count>`. One definition with an `active` stands for a field at one place and for
 * a piece of a field at another, and the way to a condition can pass the same condition again. The model writes every
 * reference out, so it knows nothing of a decision that several places share.
 *
 * definition  one to three numbers or objects, each with a condition of its own and mostly a default
 * use         the field itself, a piece in `allOf`, `oneOf` or `anyOf`, a piece of a piece, or pieces in opposite order
 * fragment    up to three fragments of the object around the field, with and without a condition
 * host        the root, an object, the rows of a list, or a definition whose rows recur
 *
 * The table leaves out the forms in which an alternative that nothing chooses and a piece that a condition chooses give one
 * address two types.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };

function create(seed) {
  const { chance, pick, count: some, many } = createDice(seed * 9173 + 5);
  const isObject = chance(0.35);
  let next = 3;
  const part = () => ({ ...N, ...(chance(0.6) && { default: next++ }) });
  const inner = (depth) => ({
    type: 'object',
    properties: { x: depth > 0 && chance(0.5) ? inner(depth - 1) : part(), ...(chance(0.5) && { y: part() }) },
  });
  const test = (up) => `${up}${pick(['a', 'b', 'c'])} ${pick(['===', '===', '===', '!=='])} ${some(1, 2)}`;
  const names = pick([['D'], ['D', 'E'], ['D', 'E'], ['D', 'E', 'F']]);
  const $defs = Object.fromEntries(
    names.map((name) => [name, { ...(isObject ? inner(some(0, 2)) : part()), controls: { active: test('../') } }]),
  );
  const use = () => ({ $ref: '#/$defs/' + pick(names), ...(!isObject && chance(0.2) && { default: next++ }) });
  const base = () => (isObject ? { type: 'object' } : part());
  const union = () => pick(['oneOf', 'anyOf']);
  const place = () =>
    pick([
      use,
      use,
      () => ({ ...base(), allOf: many(1, 2, use) }),
      () => ({ ...base(), [union()]: [use()] }),
      () => ({ ...use(), allOf: [use()] }),
      () => ({ ...use(), allOf: [{ ...use(), allOf: [use()] }] }),
      () => ({ ...base(), allOf: [{ ...use(), allOf: [use()] }, { ...use(), allOf: [use()] }] }),
      () => ({ ...base(), allOf: [{ controls: { active: test('../') }, allOf: [{ ...use(), allOf: [use()] }] }] }),
    ])();
  const host = () => {
    const fragments = many(1, 3, () => ({
      ...(chance(0.75) && { controls: { active: test('./') } }),
      properties: { [chance(0.75) ? 'p' : 'q']: place() },
    }));
    return {
      type: 'object',
      properties: { a: N, b: N, c: N, ...(chance(0.4) && { p: place() }), ...(chance(0.3) && { q: place() }) },
      [pick(['allOf', 'allOf', 'allOf', 'oneOf', 'anyOf'])]: fragments,
    };
  };
  const value = (depth = 2) =>
    isObject
      ? { ...(chance(0.7) && { x: depth > 0 && chance(0.4) ? value(depth - 1) : 7 }), ...(chance(0.5) && { y: 8 }) }
      : some(20, 29);
  const fill = (deep = 0) => ({
    a: some(1, 2),
    b: some(1, 2),
    c: some(1, 2),
    ...(chance(0.5) && { p: value() }),
    ...(chance(0.4) && { q: value() }),
    ...(deep > 0 && { s: many(1, 2, () => fill(deep - 1)) }),
  });
  const kind = pick(['root', 'root', 'object', 'rows', 'recurring']);
  const inside = host();
  let schema = inside;
  let initial;
  let at = [];
  if (kind === 'root') initial = fill();
  else if (kind === 'recurring') {
    inside.properties.s = { type: 'array', items: { $ref: '#/$defs/H' } };
    schema = { type: 'object', properties: { o: { $ref: '#/$defs/H' } } };
    $defs.H = inside;
    initial = { o: fill(2) };
    at = pick([['o'], ['o', 's', 0], ['o', 's', 0, 's', 0]]);
  } else {
    const isRows = kind === 'rows';
    schema = { type: 'object', properties: isRows ? { r: { type: 'array', items: inside } } : { o: inside } };
    initial = isRows ? { r: many(1, 2, () => fill()) } : { o: fill() };
    at = isRows ? ['r', 0] : ['o'];
  }
  const leaf = isObject ? ['x'] : [];
  const steps = many(4, 7, () =>
    pick([
      () => ({ set: [[...at, pick(['a', 'b', 'c'])], some(1, 2)] }),
      () => ({ set: [[...at, pick(['a', 'b', 'c'])], some(1, 2)] }),
      () => ({ set: [[...at, pick(['a', 'b', 'c'])], some(1, 2)] }),
      () => ({ set: [[...at, pick(['p', 'p', 'q']), ...leaf], some(30, 39)] }),
    ])(),
  );
  return { schema: { ...schema, $defs }, initial, steps };
}

for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(JSON.stringify({ name: `shared-conditions/${seed}`, ...create(seed) }));
