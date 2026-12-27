/**
 * Print the forms drawn for the origin `rows-without-prefix`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/rows-without-prefix.mjs`. Rows move and arrive as in `moved-rows.mjs`, in lists
 * that declare all rows alike. `boundary-answers.jsonl` holds a part of them.
 */
import { createDice } from '../dice.mjs';

const number = { type: 'number' };
const object = (properties, ...allOf) => ({
  type: 'object',
  properties,
  ...(allOf.length && { allOf }),
});
const list = (items, trim) => ({
  type: 'array',
  items,
  options: { omitTrailingEmpty: trim },
});
const gate = (active) => ({ controls: { active } });
const flag = (active, value) => ({
  ...number,
  ...gate(active),
  default: value,
});
const computed = (derived) => ({ ...number, controls: { derived } });
const fragment = (active, properties) => ({ ...gate(active), properties });
const choose = (value) => ({ set: ['on', value] });
function moving({ count, chance, pick }) {
  const path = '/rows/' + count(0, 1) + '/parts/' + count(0, 1);
  const test = () =>
    path + pick([' !== undefined', ' === null', '/v === 1', '/u === 2']);
  const selector = pick(['/on === 1', '/next === 2']);
  const part = {
    ...object(
      { v: number, flag: flag(pick([test(), selector]), 5) },
      fragment(pick(['./v === 1', test()]), { z: number }),
    ),
    type: chance(0.6) ? ['object', 'null'] : 'object',
  };
  const items = object(
    { extra: flag(test(), 8) },
    fragment(selector, { parts: list(part, chance(0.65)) }),
    fragment(selector.replace('===', '!=='), {
      parts: pick([number, list(number, true), object({ v: number })]),
    }),
  );
  const schema = object({
    on: number,
    next: computed('/on + 1'),
    rows: list(items, true),
    hit: flag(test(), 9),
    echo: computed(path + '/v + 2'),
  });
  const value = () =>
    pick([
      null,
      {},
      { v: count(1, 2), u: 2, z: count(1, 9) },
      { v: 1, flag: count(2, 9) },
    ]);
  const row = () => ({ parts: [value(), value()] });
  const initial = { on: count(0, 1), rows: [row()] };
  const steps = [
    { insert: ['rows', 0, row()] },
    choose(1 - initial.on),
    { remove: ['rows', 0] },
    choose(initial.on),
  ];
  return { initial, schema, steps };
}
function opening({ count, chance, pick }) {
  const path = '/box/rows/' + count(0, 1);
  const test = () =>
    path +
    pick(['/v === 1', '/u !== undefined', ' === null', ' !== undefined']);
  const when = pick(['/on === 1', '/next === 2']);
  const row = {
    ...object(
      { v: number, z: flag(test(), 5) },
      fragment(pick([when, './v === 1']), { q: number }),
    ),
    type: ['object', 'null'],
  };
  const box = {
    ...object({ rows: list(row, chance(0.5)), marker: flag(test(), 7) }),
    type: ['object', 'null'],
  };
  const schema = object(
    {
      on: number,
      next: computed('/on + 1'),
      echo: computed(path + '/u + 1'),
      hit: flag(test(), 8),
    },
    fragment(when, { box }),
    fragment(when.replace('===', '!=='), {
      box: pick([number, object({ x: number }), list(number, false)]),
    }),
  );
  const initial = { on: 0, box: pick([null, {}, count(2, 9)]) };
  const item = () =>
    pick([
      null,
      {},
      { u: count(1, 3), v: 1, z: count(2, 9), q: count(1, 9) },
      { v: 2, u: 1 },
    ]);
  const incoming = () => ({
    [pick(['merge', 'overwrite'])]: { on: 1, box: { rows: [item(), item()] } },
  });
  return {
    schema,
    initial,
    steps: [
      incoming(),
      { merge: { box: null } },
      incoming(),
      choose(0),
      choose(1),
    ],
  };
}

for (const build of [moving, opening]) {
  const drawn = new Set();
  for (let seed = 1; drawn.size < 200; seed++) {
    const form = build(createDice(seed * 65537 + 947));
    if (drawn.has(JSON.stringify(form))) continue;
    drawn.add(JSON.stringify(form));
    console.log(
      JSON.stringify({
        name: 'rows-without-prefix/' + build.name + '/' + seed,
        ...form,
      }),
    );
  }
}
