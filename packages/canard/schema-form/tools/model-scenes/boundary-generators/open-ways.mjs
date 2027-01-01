/**
 * Print the forms of `open-ways` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/open-ways.mjs`.
 *
 * Two branches that nothing chooses bring definitions to the field `p`, often the same one. A branch that does not take the
 * container of `p`, always or while a condition holds, gives settings to `p` and no children, so the children of a definition
 * come by fewer ways than the definition itself.
 *
 * `drawn` takes a fifth of the combinations of the keyword, the definition `p` refers to itself, two branches and the pieces
 * beside them. `list` and `object` take every second combination of the keyword, two branches and what stands beside them; their
 * children have children of their own.
 */
import { createDice } from '../dice.mjs';

const N = { type: 'number' };
const value = (given) => ({ ...N, default: given });
const O = (properties) => ({ type: 'object', properties });
const refer = (name) => ({ $ref: `#/$defs/${name}` });
const when = (name, piece) => ({
  controls: { active: `/${name} === 1` },
  ...piece,
});
const NOTHING = { type: 'null' };
const KEYWORDS = ['anyOf', 'oneOf'];
const print = (name, form) =>
  console.log(
    JSON.stringify({ name: `open-ways/${name}`, inject: {}, ...form }),
  );
const build = (p, $defs) => ({
  type: 'object',
  properties: { a: N, b: N, p },
  $defs,
});

const DRAWN = {
  S: { properties: { y: value(2) } },
  Q: { ...refer('S'), allOf: [when('b', { properties: { z: value(3) } })] },
  P: {
    type: ['object', 'null'],
    properties: { w: value(4) },
    allOf: [when('a', NOTHING), refer('S')],
  },
};
const drawnBranches = Object.keys(DRAWN).flatMap((name) => [
  refer(name),
  { ...NOTHING, ...refer(name) },
  { type: 'object', ...refer(name) },
  { ...refer(name), allOf: [when('a', NOTHING)] },
  { allOf: [when('b', refer(name))] },
  { allOf: [when('a', { ...NOTHING, ...refer(name) }), refer(name)] },
]);
const heads = [{}, refer('S'), refer('Q'), refer('P')];
const besides = [
  {},
  { allOf: [when('b', refer('S'))] },
  { allOf: [when('a', refer('Q'))] },
  { allOf: [refer('Q')] },
];
const { chance } = createDice(7);
for (const keyword of KEYWORDS)
  for (const [h, head] of heads.entries())
    for (const [i, one] of drawnBranches.entries())
      for (const [j, other] of drawnBranches.entries())
        for (const [k, beside] of besides.entries()) {
          if (!chance(0.2)) continue;
          print(`drawn/${keyword}/${h}/${i}/${j}/${k}`, {
            schema: build(
              {
                type: ['object', 'null'],
                ...head,
                ...beside,
                [keyword]: [one, other],
              },
              DRAWN,
            ),
            initial: chance(0.5) ? { p: {} } : { a: 1, p: { y: 5 } },
            steps: [
              { set: ['a', 1] },
              { set: ['b', 1] },
              { set: ['a', 0] },
              { set: ['p', null] },
              { merge: { p: { y: 9 } } },
              { set: ['b', 0] },
            ],
          });
        }

const LISTS = {
  S: { items: O({ t: value(1), u: N }) },
  R: { ...refer('S'), items: { properties: { r: N, t: value(5) } } },
  W: { prefixItems: [O({ t: N, r: value(9) })], items: O({ q: N }) },
};
const OBJECTS = {
  S: { properties: { y: value(2), x: N, o: O({ i: value(1) }) } },
  R: {
    ...refer('S'),
    properties: { w: N, x: value(6), o: { properties: { j: N } } },
  },
  W: { properties: { x: N, y: N, o: O({ j: value(4) }) } },
};
for (const [kind, type, $defs, given, first] of [
  ['list', 'array', LISTS, [{ t: 3 }, {}], [{}]],
  ['object', 'object', OBJECTS, { x: 1 }, { o: {} }],
]) {
  const branches = Object.keys($defs).flatMap((name) => [
    refer(name),
    { ...refer(name), ...NOTHING },
    { ...refer(name), allOf: [when('a', NOTHING)] },
    { allOf: [when('b', refer(name)), when('a', NOTHING)] },
  ]);
  const others = [{}, { allOf: [when('b', refer('R'))] }, refer('S')];
  for (const keyword of KEYWORDS)
    for (const [i, one] of branches.entries())
      for (const [j, other] of branches.entries())
        for (const [k, beside] of others.entries()) {
          if ((i + j + k) % 2) continue;
          print(`${kind}/${keyword}/${i}/${j}/${k}`, {
            schema: build(
              { type: [type, 'null'], ...beside, [keyword]: [one, other] },
              $defs,
            ),
            initial: { p: first },
            steps: [
              { set: ['a', 1] },
              { merge: { p: given } },
              { set: ['b', 1] },
              { set: ['a', 0] },
              { merge: { p: first } },
              { set: ['b', 0] },
            ],
          });
        }
}
