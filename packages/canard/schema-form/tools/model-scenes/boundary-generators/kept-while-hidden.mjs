/**
 * Print the forms of `kept-while-hidden` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/kept-while-hidden.mjs`. Nothing is drawn. Names given as arguments print those forms
 * instead, also names that the table does not hold.
 *
 * Two or three declarations give one field `k`, each always or under the condition `/a === 1` or `/b === 1`. The conditions are turned
 * off and on in every order, up to four times, with and without one write to `k` between them. What a field was given stays its own while
 * another declaration hides it, whichever is written first, so a value that leaves the output comes back with the condition.
 *
 * After the name of the table a name lists where the declarations stand (`parent`: a piece beside the field, `field`: in the field,
 * `ref`: a definition), the declarations in their order with their condition (`-` for none), the loaded value by its number, and the walk:
 * `a` and `b` turn a condition, `k` writes. `row/` puts the field in the first row of a list. The table holds the forms in which a value
 * or its field is missing where the declaration written first chooses the node, or where a hidden field leaves its value to the container.
 */
import { readFileSync } from 'node:fs';

const NUMBER = { type: 'number' };
const ROWS = { items: NUMBER };
const NAMES = { properties: { e: NUMBER } };
const DECLARATIONS = {
  R: ROWS,
  T: { prefixItems: [NUMBER] },
  P: NAMES,
  O: { type: 'object' },
  A: { type: 'array' },
  E: { type: 'object', ...NAMES },
  I: { type: 'array', ...ROWS },
  N: NUMBER,
  Z: { type: 'null' },
  U: { type: ['object', 'null'] },
  H: { title: 'K' },
};
const LOADS = [
  {},
  { k: null },
  { k: 5 },
  { k: [7] },
  { k: { e: 7 } },
  { k: { z: 7 } },
];

const when = (piece, name) =>
  name === '-' ? piece : { ...piece, controls: { active: `/${name} === 1` } };

/** Declare the field where the name says, with the declarations in their order. */
const declare = (site, parts) => {
  if (site === 'field')
    return {
      properties: {
        k: {
          allOf: parts.map(([kind, name]) => when(DECLARATIONS[kind], name)),
        },
      },
    };
  const give = (kind) =>
    site === 'parent' ? DECLARATIONS[kind] : { $ref: `#/$defs/${kind}` };
  return {
    allOf: parts.map(([kind, name]) =>
      when({ properties: { k: give(kind) } }, name),
    ),
  };
};

/** What the walk writes: a value for the first declaration that gives children, or else for the first one. */
const chooseValue = (parts) => {
  const [kind] = parts.find(([each]) => 'RTP'.includes(each)) ?? parts[0];
  if ('RTAI'.includes(kind)) return [9];
  return 'PEOU'.includes(kind) ? { e: 9 } : 9;
};

const build = (name) => {
  const segments = name.split('/').slice(1);
  const isRow = segments[0] === 'row';
  const [site, list, load, walk] = isRow ? segments.slice(1) : segments;
  const parts = list
    .split(/(?<=^[A-Z].|-[A-Z].)-/)
    .map((part) => [part[0], part[1]]);
  const { properties, ...pieces } = declare(site, parts);
  const switches = { a: NUMBER, b: NUMBER };
  const definitions = site === 'ref' && {
    $defs: Object.fromEntries(
      parts.map(([kind]) => [kind, DECLARATIONS[kind]]),
    ),
  };
  const value = chooseValue(parts);
  const isRecord = typeof value === 'object' && !Array.isArray(value);
  const state = { a: 1, b: 1 };
  const step = (key) => {
    if (key !== 'k') return { set: [[key], (state[key] = 1 - state[key])] };
    // A merge at the root would replace the list, so a row takes a number instead of a record.
    if (isRow) return { set: [['rows', 0, 'k'], isRecord ? 9 : value] };
    return isRecord ? { merge: { k: value } } : { set: [['k'], value] };
  };
  const row = { type: 'object', properties: { ...properties }, ...pieces };
  return {
    name,
    schema: isRow
      ? {
          type: 'object',
          properties: { ...switches, rows: { type: 'array', items: row } },
          ...definitions,
        }
      : {
          type: 'object',
          properties: { ...switches, ...properties },
          ...definitions,
          ...pieces,
        },
    initial: { a: 1, b: 1, ...(isRow ? { rows: [LOADS[load]] } : LOADS[load]) },
    steps: [...walk].map(step),
  };
};

const readNames = () =>
  readFileSync(
    new URL('../boundary-answers/kept-while-hidden.jsonl', import.meta.url),
    'utf8',
  )
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line).name);

const asked = process.argv.slice(2);
for (const name of asked.length > 0 ? asked : readNames())
  console.log(JSON.stringify(build(name)));
