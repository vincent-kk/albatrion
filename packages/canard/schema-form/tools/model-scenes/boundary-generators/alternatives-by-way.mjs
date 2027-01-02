/**
 * Print random forms of `alternatives-by-way` of the boundary table, one JSON object a line, without the answers of the
 * model: `node alternatives-by-way.mjs <first seed> <count>`. Two rules meet in them. A definition states a field with a
 * `oneOf` or an `anyOf` in which a condition or a tag chooses some branches and nothing chooses others, so only the chosen
 * ones restrict it (`mixed-alternatives`). And two ways bring that definition to one row or one object, at times with a
 * setting beside the reference, while a condition or a tag closes one of the ways, so the way in effect decides which
 * setting wins (`settings-by-way`).
 *
 * The engine refuses a form in which two types that always apply have nothing in common, so the table has no such form.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };
const D = { $ref: '#/$defs/D' };

function create(seed) {
  const { chance, pick, count: some, many } = createDice(seed * 8123 + 61);
  let next = 3;
  const shuffle = (list) => list.map((item) => [chance(0.5), item]).sort(([left], [right]) => left - right).map(([, item]) => item);
  const types = ['number', 'string', 'null'];
  const one = () => ({ type: chance(0.3) ? ['string', 'null'] : pick(types) });
  const plain = () => ({
    type: pick([['number', 'null'], ['string', 'null'], ['number', 'string', 'null']]),
    [pick(['oneOf', 'anyOf'])]: shuffle([
      { ...one(), ...(chance(0.4) && { default: next++ }), controls: { active: `../k === ${some(1, 2)}` } },
      ...many(1, 2, one),
    ]),
    ...(chance(0.5) && { default: next++ }),
  });
  const leaf = () => ({ ...N, ...(chance(0.5) && { default: next++ }) });
  const branch = (value, name) => ({ type: 'object', properties: { kind: { ...N, const: value }, [name]: leaf() } });
  const tagged = () => ({
    type: ['object', 'null'],
    controls: { discriminator: 'kind' },
    [pick(['oneOf', 'anyOf'])]: shuffle([branch(1, 'x'), ...(chance(0.6) ? [branch(2, 'y')] : []), { type: 'null' }]),
  });
  const isPlain = chance(0.55);
  const field = isPlain ? plain() : tagged();
  const definition = { type: 'object', properties: { k: N, p: field, m: leaf() } };
  const setting = () =>
    pick([
      () => ({ properties: { m: { ...N, default: next++ } } }),
      () => ({ properties: { p: { default: isPlain ? next++ : {} } } }),
      () => ({ properties: { p: one() } }),
      () => ({ title: 'beside' }),
    ])();
  const isRow = chance(0.75);
  const way = () => {
    const use = chance(0.6) ? { ...D, ...(isPlain || !chance(0.2) ? setting() : { title: 'beside' }) } : D;
    return { properties: { r: isRow ? { type: 'array', items: use } : use } };
  };
  // The model reads the name of a tag as `kind`.
  const isTagged = chance(0.25);
  const chooser = isTagged ? 'kind' : 'a';
  const conditions = shuffle([1, 2]);
  const ways = isTagged
    ? { controls: { discriminator: 'kind' }, oneOf: [1, 2].map((value) => ({ properties: { kind: { ...N, const: value }, ...way().properties } })) }
    : { allOf: shuffle([way(), { controls: { active: `./a === ${conditions[0]}` }, ...way() }, ...(chance(0.25) ? [{ controls: { active: `./a === ${conditions[1]}` }, ...way() }] : [])]) };
  const value = () =>
    isPlain
      ? pick([some(20, 29), 't', null])
      : pick([() => ({ kind: some(1, 2), x: some(20, 29), y: 7 }), () => ({ kind: 9 }), () => ({}), () => null])();
  const row = () => ({ k: some(1, 2), ...(chance(0.6) && { p: value() }) });
  const fill = () => (isRow ? many(1, 2, row) : row());
  const at = isRow ? ['r', 0] : ['r'];
  const steps = many(3, 6, () =>
    pick([
      () => ({ set: [[chooser], some(1, 2)] }),
      () => ({ set: [[chooser], some(1, 2)] }),
      () => ({ set: [[...at, 'k'], some(1, 2)] }),
      () => ({ set: [[...at, 'p'], value()] }),
      () => ({ set: [['r'], fill()] }),
    ])(),
  );
  return {
    schema: { type: 'object', properties: { [chooser]: N }, ...ways, $defs: { D: definition } },
    initial: { [chooser]: some(1, 2), ...(chance(0.85) && { r: fill() }) },
    steps,
  };
}

for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
  console.log(JSON.stringify({ name: `alternatives-by-way/${seed}`, ...create(seed) }));
