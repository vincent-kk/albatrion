/**
 * Print the forms drawn for the origin `moved-rows`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/moved-rows.mjs`. Rows of a list with a prefix move across its end, so another
 * declaration receives what they hold. `boundary-answers.jsonl` holds a part of them; its forms under `moved-rows/small/` are
 * written by hand, and those under `moved-rows/cut/` are forms of `stored` up to the first input that once went wrong.
 */
import { createDice } from '../dice.mjs';

const number = { type: 'number' };
const gate = (active) => ({ controls: { active } });
const formula = (derived) => ({ ...number, controls: { derived } });
const showing = (active, value) => ({
  ...number,
  default: value,
  ...gate(active),
});
const object = (properties, ...allOf) => ({
  type: 'object',
  properties,
  ...(allOf.length && { allOf }),
});
const fragment = (test, properties) => ({ ...gate(test), properties });
const list = (items, prefix, trim) => ({
  type: 'array',
  ...(prefix && { prefixItems: [prefix] }),
  ...(items && { items }),
  ...(trim && { options: { omitTrailingEmpty: true } }),
});
const turn = (n) => ({ set: ['on', n] });
const front = (entry) => ({ insert: ['rows', 0, entry] });
const drop = { remove: ['rows', 0] };
const maybe = (yes, part) => (yes ? part : {});
const families = {};
families.cross = ({ pick, count, chance }) => {
  const place = '/rows/' + count(0, 2);
  const test = () =>
    place +
    pick([
      '/v === 1',
      '/u !== undefined',
      '/u === 2',
      ' === undefined',
      ' === null',
    ]);
  const item = () => ({
    ...object(
      {
        ...maybe(chance(0.75), {
          v: chance(0.5) ? number : showing('/on === 1', 3),
        }),
        ...maybe(chance(0.5), { x: showing(test(), 5) }),
      },
      fragment(pick([test(), '/on === 1', './v === 1']), {
        z: chance(0.6) ? number : { ...number, default: 7 },
      }),
    ),
    ...maybe(chance(0.5), { type: ['object', 'null'] }),
    ...maybe(chance(0.35), { options: { omitEmpty: true } }),
  });
  const tail = pick([item(), item(), undefined, number]);
  const schema = object({
    on: number,
    rows: list(tail, item(), chance(0.7)),
    hit: showing(test(), 4),
    echo: formula(place + '/u + 2'),
  });
  const row = () =>
    pick([
      null,
      {},
      { v: count(1, 2), u: count(1, 2), z: count(8, 13) },
      { v: 1, z: 9, x: 6 },
      { u: 1, v: 2, x: 9, z: 4 },
    ]);
  const initial = {
    on: count(0, 1),
    rows: [
      { ...row(), a: 1 },
      { ...row(), a: 2 },
    ],
  };
  return {
    schema,
    initial,
    steps: [front(row()), turn(1 - initial.on), drop, turn(initial.on)],
  };
};
families.nested = ({ pick, count, chance }) => {
  const place = '/rows/' + count(0, 1) + '/inner/' + count(0, 1);
  const test = () =>
    place + pick(['/v === 1', '/u === 2', ' !== undefined', ' === null']);
  const entry = () => ({
    ...object({ v: number, flag: showing(pick([test(), '/on === 1']), 5) }),
    ...maybe(chance(0.4), { type: ['object', 'null'] }),
  });
  const row = () =>
    object({
      inner: list(pick([undefined, number, entry()]), entry(), chance(0.7)),
      x: showing(test(), 8),
    });
  const schema = object({
    on: number,
    rows: list(row(), row(), chance(0.7)),
    hit: showing(test(), 7),
    echo: formula(place + '/v + 3'),
  });
  const value = () =>
    pick([
      {},
      null,
      { v: 1, u: 2 },
      { v: 2, flag: 6 },
      { u: 1, v: count(3, 7) },
    ]);
  const pack = () => ({
    inner: [value(), value()],
    ...maybe(chance(0.5), { x: count(4, 12) }),
  });
  const initial = {
    on: 0,
    rows: [
      {
        inner: [
          { ...value(), a: 1 },
          { ...value(), a: 2 },
        ],
      },
    ],
  };
  return {
    schema,
    initial,
    steps: [
      front(pack()),
      { insert: [['rows', 1, 'inner'], 0, value()] },
      turn(1),
      drop,
    ],
  };
};
families.packet = ({ pick, count, chance }) => {
  const path = '/packet/rows/' + count(0, 1);
  const test = () =>
    path +
    pick([
      '/v === 1',
      '/u !== undefined',
      '/u === 2',
      ' !== undefined',
      ' === null',
    ]);
  const on = pick(['/on === 1', '/mode === 2']);
  const item = () => ({
    ...object(
      { v: number, t: showing(pick([test(), on]), 6) },
      fragment(pick([test(), on, './v === 1']), {
        z: { ...number, default: 8 },
      }),
    ),
    ...maybe(chance(0.6), { type: ['object', 'null'] }),
  });
  const rows = list(item(), chance(0.6) ? item() : null, chance(0.75));
  const packet = {
    ...object({ rows, seen: showing(test(), 9) }),
    type: ['object', 'null'],
  };
  const branches = [
    fragment(on, { packet }),
    fragment(on.replace('===', '!=='), {
      packet: pick([
        number,
        { type: ['number', 'null'] },
        object({ m: number }),
        list(number),
      ]),
    }),
  ];
  const schema = object(
    {
      on: number,
      mode: formula('/on + 1'),
      hit: showing(test(), 4),
      echo: formula(path + '/v + 1'),
    },
    ...(chance(0.5) ? branches : branches.reverse()),
  );
  const row = () =>
    pick([
      null,
      {},
      { v: count(1, 2), u: count(1, 2), z: count(8, 14) },
      { v: 1, z: 9, t: 6 },
      { u: 1, v: 2, t: 9, z: 4 },
    ]);
  const pack = () => ({
    rows: [row(), row()],
    ...maybe(chance(0.5), { seen: count(1, 9) }),
  });
  const initial = { on: 0, packet: pick([null, 2, {}, [1], pack()]) };
  const give = (n) => ({
    [pick(['merge', 'overwrite'])]: { on: n, packet: pack() },
  });
  return {
    schema,
    initial,
    steps: [
      give(1),
      turn(0),
      give(0),
      turn(1),
      { merge: { packet: null } },
      give(1),
    ],
  };
};
families.switching = ({ pick, count, chance }) => {
  const path = '/rows/' + count(0, 1);
  const test = () =>
    path + pick(['/v === 1', '/u === 1', ' !== undefined', ' !== null']);
  const row = () =>
    object(
      { v: number, t: showing(test(), 7) },
      fragment(pick([test(), '/on === 1', './v === 1']), {
        z: { ...number, default: 8 },
      }),
    );
  const prefix = chance(0.6) ? row() : null;
  const rows = list(undefined, prefix, chance(0.5));
  const deciding = pick(['/mode === 1', test(), test()]);
  const schema = object(
    { on: number, mode: formula(path + '/u'), rows, seen: showing(test(), 4) },
    fragment('/on === 1 && ' + deciding, {
      rows: list(row(), null, chance(0.65)),
    }),
    fragment('/on === 2', {
      rows: list(
        pick([
          number,
          row(),
          { type: ['object', 'null'], properties: { v: number } },
        ]),
        null,
        chance(0.5),
      ),
    }),
  );
  const make = () =>
    pick([
      null,
      {},
      { u: 1, v: 2, z: count(3, 12) },
      { v: 1, t: count(2, 7) },
      { v: 1, u: 1, t: 3, z: 5 },
    ]);
  const initial = { on: 0, rows: [make(), make()] };
  return {
    schema,
    initial,
    steps: [
      turn(1),
      front(make()),
      turn(2),
      drop,
      { merge: { on: 1, rows: [make(), make()] } },
      turn(0),
    ],
  };
};
families.stored = ({ pick, count, chance }) => {
  const trigger = pick(['/on === 1', '/mode === 2']);
  const entry = () => ({
    ...object(
      { v: chance(0.5) ? number : showing(trigger, 4) },
      fragment('./v === 1', { flag: { ...number, default: 6 } }),
    ),
    ...maybe(chance(0.5), { type: ['object', 'null'] }),
  });
  const row = () => {
    const receiving = {
      inner: list(pick([undefined, entry(), number]), entry(), chance(0.75)),
    };
    const other = {
      inner: pick([
        number,
        { type: ['number', 'null'] },
        object({ u: number }),
        list(number),
      ]),
    };
    const options = [
      fragment(trigger, receiving),
      fragment(trigger.replace('===', '!=='), other),
    ];
    return object(
      { p: showing(trigger, 9) },
      ...(chance(0.5) ? options : options.reverse()),
    );
  };
  const schema = object({
    on: number,
    mode: formula('/on + 1'),
    rows: list(row(), row(), chance(0.7)),
  });
  const value = () =>
    pick([
      null,
      {},
      { v: count(1, 3), flag: count(3, 12) },
      { v: 1, u: 1, flag: 8 },
    ]);
  const pack = () => ({
    inner: [value(), value()],
    ...maybe(chance(0.5), { p: count(1, 10) }),
  });
  const initial = { on: count(0, 1), rows: [pack()] };
  return {
    schema,
    initial,
    steps: [
      front(pack()),
      turn(1 - initial.on),
      drop,
      turn(initial.on),
      { merge: { on: 1, rows: [pack()] } },
      turn(0),
    ],
  };
};

for (const [family, build] of Object.entries(families)) {
  const size = ['nested', 'switching'].includes(family) ? 200 : 400;
  const drawn = new Set();
  for (let seed = 1; drawn.size < size; seed++) {
    const form = build(createDice(seed * 65537 + 173));
    if (drawn.has(JSON.stringify(form))) continue;
    drawn.add(JSON.stringify(form));
    console.log(
      JSON.stringify({ name: 'moved-rows/' + family + '/' + seed, ...form }),
    );
  }
}

/**
 * The first reading of an input asks at `/rows/1` for a place that a moved row holds as the list's own value, which is no
 * field there yet.
 */
const READINGS = {
  present: ' !== undefined',
  'not-null': ' !== null',
  absent: ' === undefined',
  key: '/u === 1',
};
for (const box of ['key', 'list'])
  for (const trim of [false, true])
    for (const tail of ['number', 'string', 'array'])
      for (const [reading, test] of Object.entries(READINGS))
        for (const written of [{}, { u: 1 }]) {
          const isKey = box === 'key';
          const place = '/rows/1' + (isKey ? '/inner' : '') + '/1';
          const wrap = (inner) => (isKey ? object({ inner }) : inner);
          const hold = (inner) => (isKey ? { inner } : inner);
          const flag = showing(place + test, 5);
          const name = [box, trim ? 'trimmed' : 'whole', tail, reading];
          console.log(
            JSON.stringify({
              name: ['moved-rows/first-reading', ...name, written.u ?? 0].join(
                '/',
              ),
              schema: object({
                rows: list(
                  wrap(list({ type: tail }, object({}))),
                  wrap(list(undefined, object({ flag }), trim)),
                ),
              }),
              initial: { rows: [hold([{}, written])] },
              steps: [front(hold([null]))],
            }),
          );
        }
